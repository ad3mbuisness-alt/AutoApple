const r = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}/health`).catch(() => null);
process.exit(r && r.ok ? 0 : 1);

export {};
