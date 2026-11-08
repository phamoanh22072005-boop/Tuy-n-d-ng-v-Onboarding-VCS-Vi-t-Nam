import net from "node:net";
export async function startTestSmtp() {
  const messages: string[] = [];
  const smtp = net.createServer((socket) => {
    socket.setEncoding("utf8");
    socket.write("220 localhost test SMTP\r\n");
    let buffer = "",
      data = false;
    socket.on("data", (chunk: string) => {
      buffer += chunk;
      while (buffer.includes("\r\n")) {
        const end = buffer.indexOf("\r\n"),
          line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (data) {
          if (line === ".") {
            data = false;
            socket.write("250 accepted\r\n");
          } else messages.push(line);
          continue;
        }
        if (/^EHLO|^HELO/i.test(line)) socket.write("250 localhost\r\n");
        else if (line === "DATA") {
          data = true;
          socket.write("354 End with dot\r\n");
        } else if (line === "QUIT") socket.end("221 Bye\r\n");
        else socket.write("250 OK\r\n");
      }
    });
  });
  await new Promise<void>((resolve) => smtp.listen(0, "127.0.0.1", resolve));
  const old = {
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    user: process.env.SMTP_USER,
  };
  process.env.SMTP_HOST = "127.0.0.1";
  process.env.SMTP_PORT = String((smtp.address() as net.AddressInfo).port);
  delete process.env.SMTP_USER;
  return {
    messages,
    async close() {
      await new Promise<void>((resolve) => smtp.close(() => resolve()));
      for (const [key, value] of [
        ["SMTP_HOST", old.host],
        ["SMTP_PORT", old.port],
        ["SMTP_USER", old.user],
      ]) {
        if (value === undefined) delete process.env[key!];
        else process.env[key!] = value;
      }
    },
  };
}
