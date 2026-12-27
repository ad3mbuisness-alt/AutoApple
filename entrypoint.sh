#!/bin/sh
set -e
Xvfb :99 -screen 0 1440x900x24 &
sleep 1
x11vnc -display :99 -forever -shared -nopw -localhost -rfbport 5900 &
websockify --web=/usr/share/novnc 6080 localhost:5900 &
exec node dist/worker.js