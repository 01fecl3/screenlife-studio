#!/bin/sh
set -eu
export MACOSX_DEPLOYMENT_TARGET="${MACOSX_DEPLOYMENT_TARGET:-14.0}"
cd "$(dirname "$0")/.."
root=$(pwd)
version=7.1.3
archive="ffmpeg-$version.tar.xz"
mkdir -p build/encoder
cd build/encoder
if [ ! -f "$archive" ]; then
  curl -fL --retry 3 "https://ffmpeg.org/releases/$archive" -o "$archive.partial"
  mv "$archive.partial" "$archive"
fi
printf '%s  %s\n' f0bf043299db9e3caacb435a712fc541fbb07df613c4b893e8b77e67baf3adbe "$archive" | shasum -a 256 -c -
tar -xf "$archive"
cd "ffmpeg-$version"
if [ -f ffbuild/config.mak ]; then make distclean; fi
./configure --disable-autodetect --disable-network --disable-doc --disable-debug --disable-ffplay --disable-ffprobe --disable-everything \
  --enable-ffmpeg --enable-zlib --enable-videotoolbox --enable-audiotoolbox \
  --enable-protocol=file,pipe --enable-demuxer=image2pipe,mov,wav,matroska --enable-muxer=mp4,wav \
  --enable-decoder=png,aac,mp3,opus,vorbis,alac,flac,pcm_s16le,pcm_s24le,pcm_f32le \
  --enable-parser=png,aac,mpegaudio,opus --enable-encoder=h264_videotoolbox,aac,pcm_s16le \
  --enable-filter=scale,format,aresample,aformat,volume,adelay,amix,alimiter,apad,trim,atrim
make -j4 ffmpeg
cp ffmpeg COPYING.LGPLv2.1 "$root/build/encoder/"
