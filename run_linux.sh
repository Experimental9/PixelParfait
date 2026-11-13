#!/bin/bash
# Runs PixelParfait straight from this folder, without installing.
cd "$(dirname "$0")/app" && exec python3 pixelpret.py "$@"
