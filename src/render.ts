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
  template: { id: string; source?: string },
) {
  const body = [
    '{\\LARGE\\bfseries ' + escapeTex(d.fullName) + '}\\par',
    ...['headline', 'location', 'email', 'phone']
      .filter((k) => d[k])
      .map((k) => escapeTex(d[k]) + '\\par'),
    ...Object.keys(labels)
      .filter((k) => d[k])
      .map((k) => '\\section*{' + labels[k] + '}\n' + escapeTex(d[k])),
  ].join('\n');
  if (template.source) {
    const marker = /^ *% *CAREERMATCH_BODY *\r?$/m;
    if (!marker.test(template.source))
      throw new BadRequestException(
        'Put % CAREERMATCH_BODY on a separate line inside your document.',
      );
    return template.source.replace(marker, () => body);
  }
  const font =
    template.id === 'builtin-classic'
      ? 'rm'
      : template.id === 'builtin-technical'
        ? 'tt'
        : 'sf';
  return (
    '\\documentclass[11pt]{article}\n\\usepackage[T1]{fontenc}\n\\usepackage[margin=22mm]{geometry}\n\\renewcommand{\\familydefault}{\\' +
    font +
    'default}\n\\setlength{\\parindent}{0pt}\n\\begin{document}\n' +
    body +
    '\n\\end{document}\n'
  );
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
