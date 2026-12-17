import { spawn, execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
const labels: Record<string, string> = {
  summary: 'Summary',
  skills: 'Skills',
  experienceHighlights: 'Experience',
  educationHighlights: 'Education',
  projects: 'Projects',
  certificationHighlights: 'Certifications',
  languages: 'Languages',
};
function escapeTex(value: string) {
  return value
    .replace(
      /[\\{}&%$#_^~]/g,
      (c) =>
        ({
          '\\': '\\textbackslash{}',
          '^': '\\textasciicircum{}',
          '~': '\\textasciitilde{}',
        })[c] ?? '\\' + c,
    )
    .replace(/\r?\n/g, '\\par\n');
}
export function source(
  d: Record<string, string>,
  template: { id: string; source?: string; language?: string },
) {
  const headings =
    template.language === 'fr'
      ? {
          summary: 'Profil',
          skills: 'Compétences',
          experienceHighlights: 'Expérience professionnelle',
          educationHighlights: 'Formation',
          projects: 'Projets',
          certificationHighlights: 'Certifications',
          languages: 'Langues',
        }
      : labels;
  const classic = template.id === 'builtin-classic',
    technical = template.id === 'builtin-technical';
  const sections = Object.keys(headings).filter((k) => d[k]?.trim());
  if (technical)
    sections.sort((a, b) => Number(b === 'skills') - Number(a === 'skills'));
  const contacts = ['email', 'phone', 'location']
    .filter((k) => d[k]?.trim())
    .map((k) => escapeTex(d[k]))
    .join(' \\enspace\\textperiodcentered\\enspace ');
  const body = [
    '{\\Huge\\bfseries ' + escapeTex(d.fullName) + '\\par}',
    d.headline ? '\\smallskip{\\large ' + escapeTex(d.headline) + '\\par}' : '',
    '\\medskip{\\small ' + contacts + '\\par}',
    ...sections.map(
      (k) =>
        '\\section*{' +
        headings[k] +
        '}\n' +
        d[k]
          .split(/\r?\n/)
          .filter((v) => v.trim())
          .map((v) => escapeTex(v.trim()) + '\\par')
          .join('\n\\smallskip\n'),
    ),
  ].join('\n');
  if (template.source) {
    const marker = /^ *% *CAREERMATCH_BODY *\r?$/m;
    if (!marker.test(template.source))
      throw new BadRequestException(
        'Put % CAREERMATCH_BODY on a separate line inside your document.',
      );
    return template.source.replace(marker, () => body);
  }
  const color = classic ? '273043' : technical ? '244F86' : '096B60';
  const font = classic ? 'rm' : 'sf';
  return [
    '\\documentclass[a4paper,11pt]{article}',
    '\\usepackage[T1]{fontenc}',
    '\\usepackage{helvet,mathptmx,courier}',
    '\\usepackage[margin=19mm]{geometry}',
    '\\usepackage{xcolor}',
    '\\input{glyphtounicode}\\pdfgentounicode=1',
    '\\definecolor{accent}{HTML}{' + color + '}',
    '\\renewcommand{\\familydefault}{\\' + font + 'default}',
    '\\setlength{\\parindent}{0pt}\\setlength{\\emergencystretch}{3em}',
    '\\pagestyle{empty}\\raggedright\\linespread{1.08}',
    '\\makeatletter\\renewcommand\\section{\\@startsection{section}{1}{0pt}{13pt}{5pt}{\\color{accent}\\large\\bfseries' +
      (technical ? '\\ttfamily' : '') +
      '}}\\makeatother',
    '\\begin{document}',
    '{\\color{accent}\\rule{\\linewidth}{1.8pt}}\\par\\medskip',
    body,
    '\\end{document}',
  ].join('\n');
}
let active = false;
export async function compile(tex: string) {
  if (active)
    throw new ServiceUnavailableException('Compiler busy. Retry shortly.');
  active = true;
  try {
    return await new Promise<Buffer>((resolve, reject) => {
      const name = 'career-' + randomUUID();
      const proc = spawn(
        'docker',
        [
          'run',
          '--rm',
          '--pull=never',
          '--name',
          name,
          '-i',
          '--network=none',
          '--read-only',
          '--cap-drop=ALL',
          '--security-opt=no-new-privileges',
          '--pids-limit=48',
          '--cpus=1',
          '--memory=256m',
          '--tmpfs',
          '/tmp:rw,noexec,nosuid,size=32m,mode=1777',
          'careermatch-tex:local',
        ],
        { windowsHide: true },
      );
      let size = 0,
        stopped = false;
      const chunks: Buffer[] = [];
      function stop() {
        if (stopped) return;
        stopped = true;
        proc.kill();
        execFile(
          'docker',
          ['rm', '-f', name],
          { windowsHide: true, timeout: 5000 },
          () => {},
        );
        reject(
          new ServiceUnavailableException(
            'PDF exceeded the time or size limit.',
          ),
        );
      }
      const timer = setTimeout(stop, 30000);
      proc.stdout.on('data', (chunk: Buffer) => {
        size += chunk.length;
        if (size > 8000000) stop();
        else chunks.push(chunk);
      });
      proc.stderr.resume();
      proc.on('error', () =>
        reject(new ServiceUnavailableException('Docker unavailable.')),
      );
      proc.on('close', (code) => {
        clearTimeout(timer);
        const pdf = Buffer.concat(chunks);
        if (code || pdf.subarray(0, 5).toString() !== '%PDF-')
          reject(
            new BadRequestException(
              'PDF failed. Check the template, supported characters and local compiler.',
            ),
          );
        else resolve(pdf);
      });
      proc.stdin.on('error', () => {});
      proc.stdin.end(tex);
    });
  } finally {
    active = false;
  }
}
