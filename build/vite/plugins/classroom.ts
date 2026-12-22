import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

import type { Entry, Round } from '../../../src/lab/workshop/experiment';

import { Buffer } from 'node:buffer';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';

import { classroomPage } from '../../../scripts/classroom-page.mjs';
import { reading } from './reading.js';

interface Room {
  teacher: string;
  room: string;
  title: string;
  rounds: (Omit<Round, 'entries'> & {
    entries: (Entry & { student: string })[];
  })[];
  revision: number;
  last: number;
  lan: string;
  server?: Server;
}
const endpoint = '/__classroom/lesson';
const join = '/__classroom/student';
const allowed = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
function send(res: ServerResponse, code: number, body: unknown) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}
function field(value: unknown, max: number) {
  return typeof value === 'string' && value.length <= max ? value.trim() : '';
}
async function read(req: IncomingMessage) {
  const parts: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 12_000) {
      throw new Error('请求过大');
    }
    parts.push(chunk);
  }
  const data = JSON.parse(Buffer.concat(parts).toString('utf8'));
  if (!data || typeof data !== 'object') {
    throw new Error('格式错误');
  }
  return data as Record<string, unknown>;
}
function closeLan(room: Room) {
  room.server?.close();
  room.server?.closeAllConnections();
  room.server = undefined;
  room.lan = '';
}
function lanAddress() {
  const entries = Object.entries(networkInterfaces()).flatMap(([name, items]) =>
    (items ?? []).map((ip) => ({ name, ...ip })),
  );
  return entries
    .filter(
      (ip) =>
        !ip.internal &&
        ip.family === 'IPv4' &&
        /^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip.address),
    )
    .sort(
      (a, b) =>
        Number(/virtual|vethernet|vmware|wsl/i.test(a.name)) -
        Number(/virtual|vethernet|vmware|wsl/i.test(b.name)),
    )[0]?.address;
}

// 只在老师明确开启后，在内网地址提供单独的作答页。这个端口没有 Vite、代理或文件目录。
export function classroomPlugin(): Plugin {
  const rooms = new Map<string, Room>();
  let studentPage: Promise<string> | undefined;
  function remove(room: Room) {
    closeLan(room);
    rooms.delete(room.teacher);
  }
  async function openLan(room: Room) {
    if (room.server) {
      return;
    }
    const host = lanAddress();
    if (!host) {
      throw new Error('未找到局域网');
    }
    const server = createServer((req, res) => {
      void serve(req, res, room);
    });
    room.server = server;
    await new Promise<void>((ok, fail) => {
      server.once('error', fail);
      server.listen(0, host, ok);
    });
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('局域网入口启动失败');
    }
    room.lan = 'http://' + host + ':' + address.port + join + '#' + room.room;
  }
  async function serve(
    req: IncomingMessage,
    res: ServerResponse,
    lanRoom?: Room,
  ) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    const fail = (message: string, code = 400) => send(res, code, { message });
    try {
      const host = req.headers.host ?? '';
      const local =
        allowed.includes(req.socket.remoteAddress ?? '') &&
        /^(?:127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(host);
      if (lanRoom ? !lanRoom.lan.startsWith('http://' + host + '/') : !local) {
        return fail('入口无效', 403);
      }
      if (req.url === join && req.method === 'GET') {
        // 所有小组复用同一份独立页面，课堂数据仍按邀请链接和学生身份隔离。
        studentPage ??= classroomPage(
          'src/lab/workshop/student.ts',
          '学生实验台 · 赣学实验室',
        );
        const doc = await studentPage.catch((error: unknown) => {
          studentPage = undefined;
          console.error('学生页加载失败', error);
          return '';
        });
        if (!doc) {
          return fail('暂时无法加载学生页，请刷新重试。', 503);
        }
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy':
            "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'",
        });
        res.end(doc);
        return;
      }
      if (
        req.url !== endpoint ||
        req.method !== 'POST' ||
        req.headers.origin !== 'http://' + host ||
        !req.headers['content-type']?.startsWith('application/json')
      ) {
        return fail('无效请求', 403);
      }
      const data = await read(req);
      const action = field(data.action, 20);
      const teacher = field(data.teacher, 40);
      const guest = field(data.student, 40);
      const question = field(data.question, 160);
      const value = field(data.text, 240);
      const fromTeacher = !lanRoom && (action === 'start' || !!teacher);
      const setup = fromTeacher ? reading(data.model) : undefined;
      let room: Room | undefined;
      if (fromTeacher && action === 'start') {
        if (!question || !setup || rooms.size >= 24) {
          return fail('请填写问题，或结束不再使用的课堂。');
        }
        room = {
          teacher: randomUUID(),
          room: randomUUID(),
          last: Date.now(),
          title: field(data.title, 60),
          rounds: [],
          lan: '',
          revision: 0,
        };
        rooms.set(room.teacher, room);
      } else if (fromTeacher) {
        room = rooms.get(teacher);
      } else {
        if (
          !['answer', 'student'].includes(action) ||
          !/^[\da-f]{32}$/.test(guest)
        ) {
          return fail('仅支持学生作答', 403);
        }
        room = lanRoom ?? [...rooms.values()].find((r) => r.room === data.room);
        if (room?.room !== data.room) {
          room = undefined;
        }
      }
      if (!room) {
        return fail('课堂已结束', 410);
      }
      if (fromTeacher) {
        room.last = Date.now();
      }
      const current = room.rounds[0];
      switch (action) {
        case 'answer': {
          if (!current || data.round !== current.id) {
            return fail('老师已换题，请重新查看问题。', 409);
          }
          if (!value || current.entries.length >= 300 || room.revision > 2000) {
            return fail('请填写回答，或联系老师检查课堂容量。');
          }
          const student = fromTeacher ? '' : guest;
          if (
            student &&
            current.entries.filter((e) => e.student === student).length >= 8
          ) {
            return fail('本题已经发言 8 次，请等待老师继续提问。');
          }
          const name = field(data.name, 20) || '匿名同学';
          const model = reading(data.model, current.model, current.task);
          if (data.model !== undefined && !model) {
            return fail('实验条件与题目不一致，请还原题目后重试。');
          }
          current.entries.unshift({
            id: room.revision + 1,
            model,
            name,
            text: value,
            reply: '',
            student,
          });
          break;
        }
        case 'ask':
        case 'start': {
          if (!question || room.rounds.length >= 50) {
            return fail('问题不能为空，每场互动最多 50 题。');
          }
          if (
            !setup ||
            (current && current.model.geometry !== setup.geometry)
          ) {
            return fail('请检查实验参数。');
          }
          room.rounds.unshift({
            id: room.rounds.length + 1,
            model: setup,
            question,
            task: typeof data.task === 'number' ? data.task : 0,
            entries: [],
          });
          break;
        }
        case 'closeLan': {
          closeLan(room);
          break;
        }
        case 'end': {
          remove(room);
          return send(res, 200, {});
        }
        case 'lan': {
          try {
            await openLan(room);
          } catch {
            closeLan(room);
            return fail('无法开启局域网，请检查电脑的网络连接。');
          }
          break;
        }
        case 'reply': {
          const round = room.rounds.find((r) =>
            r.entries.some((e) => e.id === data.entry),
          );
          const entry = round?.entries.find((e) => e.id === data.entry);
          if (!value || !entry || !round) {
            return fail('找不到发言或点评为空。');
          }
          const hint = reading(data.hint, round.model, round.task);
          if (data.hint !== undefined && !hint) {
            return fail('请使用本题的实验模型进行点评。');
          }
          entry.hint = hint;
          entry.reply = value;
          break;
        }
        case 'state':
        case 'student': {
          if (data.revision === room.revision) {
            return send(res, 200, {});
          }
          break;
        }
        default: {
          return fail('未知操作');
        }
      }
      if (!['state', 'student'].includes(action)) {
        room.revision++;
      }
      const rounds = room.rounds.map((r) => ({
        ...r,
        entries: r.entries
          .filter((e) => fromTeacher || e.student === guest)
          .map(({ id, name, text, reply, model, hint }) => ({
            id,
            name,
            text,
            reply,
            model,
            hint,
          })),
      }));
      const { revision } = room;
      if (fromTeacher) {
        return send(res, 200, {
          revision,
          rounds,
          room: room.room,
          teacher: room.teacher,
          lan: room.lan,
        });
      }
      // 每个学生只接收自己的发言、实验和点评。
      return send(res, 200, {
        revision,
        title: room.title,
        rounds,
      });
    } catch {
      fail('请求格式错误或内容过长。');
    }
  }
  return {
    name: 'teaching-classroom',
    apply: 'serve',
    configureServer(server) {
      server.watcher.on('change', (filename) => {
        if (filename.replaceAll('\\', '/').includes('/src/lab/workshop/')) {
          studentPage = undefined;
        }
      });
      server.middlewares.use((req, res, next) => {
        if (req.url !== join && req.url !== endpoint) {
          next();
          return;
        }
        void serve(req, res);
      });
      const timer = setInterval(() => {
        for (const room of rooms.values()) {
          if (Date.now() - room.last > 30 * 60 * 1000) {
            remove(room);
          }
        }
      }, 60_000);
      timer.unref();
      server.httpServer?.once('close', () => {
        clearInterval(timer);
        for (const room of rooms.values()) {
          remove(room);
        }
      });
    },
  };
}
