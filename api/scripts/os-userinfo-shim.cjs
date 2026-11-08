const os = require("node:os");
if (!os.userInfo.__codexShimmed) {
  const original = os.userInfo;
  function shimmed(options) {
    try {
      return original.call(this, options);
    } catch {
      return {
        username: process.env.USERNAME || "codex",
        homedir: os.homedir(),
        shell: process.platform === "win32" ? "powershell.exe" : "/bin/sh",
        uid: -1,
        gid: -1
      };
    }
  }
  shimmed.__codexShimmed = true;
  os.userInfo = shimmed;
}
module.exports = {};
