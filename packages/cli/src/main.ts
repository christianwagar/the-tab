import { spawn } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { homedir } from "node:os";
import { stdin, stdout } from "node:process";
import { runCli } from "./run";

const code = await runCli(process.argv.slice(2), {
  stdout: (text) => {
    stdout.write(text);
  },
  stderr: (text) => {
    process.stderr.write(text);
  },
  isTTY: Boolean(stdin.isTTY),
  env: process.env,
  home: homedir(),
  cwd: process.cwd(),
  open: openUrl,
  ask: askLine,
});

process.exitCode = code;

function openUrl(url: string): void {
  const command =
    process.platform === "darwin" ? "open" : process.platform === "win32" ? "cmd" : "xdg-open";
  const args = process.platform === "win32" ? ["/c", "start", "", url] : [url];
  const child = spawn(command, args, { stdio: "ignore", detached: true });
  child.unref();
}

async function askLine(prompt: string): Promise<string> {
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    return await rl.question(prompt);
  } finally {
    rl.close();
  }
}
