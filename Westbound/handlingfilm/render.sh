#!/usr/bin/env bash
# Nano Code2Video • Three.js, Node, Playwright, Python with NumPy and FFmpeg
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p out build
python audio.py
node -e 'const fs=require("node:fs"),html="<canvas id=land></canvas>"+fs.readFileSync("../src/controls.html","utf8");
const fn="build/capture.cjs",driver=fs.readFileSync("capture.cjs","utf8");
fs.writeFileSync(fn,driver.replace("const exe=findBrowser()","const exe=\"C:/Program Files/Google/Chrome/Application/chrome.exe\"").replace("--use-angle=vulkan","--use-angle=d3d11").replace("--enable-features=Vulkan","--enable-unsafe-swiftshader"));
require("esbuild").buildSync({entryPoints:["scene.js"],bundle:true,format:"esm",loader:{".webp":"dataurl"},define:{__TEST__:"true"},outfile:"build/scene.js",banner:{js:"let seed318=317; Math.random=()=>((seed318=Math.imul(1664525,seed318)+1013904223>>>0)/4294967296);window.requestAnimationFrame=()=>0;document.body.innerHTML="+JSON.stringify(html)+";"}})'
(cd build && node capture.cjs silent.mp4)
ffmpeg -v error -y -i build/silent.mp4 -i build/audio.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -movflags +faststart out/final.mp4
