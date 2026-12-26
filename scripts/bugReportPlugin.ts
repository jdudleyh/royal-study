/// <reference types="node" />
import { appendFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { Plugin } from 'vite';

const FILE_NAME = 'bug-reports.jsonl';
const MAX_REPORT_BYTES = 100_000;
const MAX_FILE_BYTES = 5_000_000;

/**
 * Dev server only: appends bug reports from src/ui/bugReports.ts to bug-reports.jsonl,
 * one JSON object per line. The size limits matter because `--host` opens the server
 * to the local network.
 */
export function bugReportPlugin(): Plugin {
  return {
    name: 'bug-reports',
    apply: 'serve',
    configureServer(server) {
      const file = join(server.config.root, FILE_NAME);
      server.middlewares.use('/__bug-report', async (request, response) => {
        const reply = (status: number) => {
          response.statusCode = status;
          response.end();
        };
        if (request.method !== 'POST') return reply(405);
        if (request.headers['content-type'] !== 'application/json') return reply(415);
        try {
          const chunks: Buffer[] = [];
          let size = 0;
          for await (const chunk of request as AsyncIterable<Buffer>) {
            size += chunk.length;
            if (size > MAX_REPORT_BYTES) return reply(413);
            chunks.push(chunk);
          }
          const report: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          const fileSize = await stat(file).then((info) => info.size, () => 0);
          if (fileSize > MAX_FILE_BYTES) return reply(507);
          await appendFile(file, `${JSON.stringify(report)}\n`);
          server.config.logger.warn(`Bug report saved to ${FILE_NAME}`);
          reply(204);
        } catch {
          reply(400);
        }
      });
    },
  };
}
