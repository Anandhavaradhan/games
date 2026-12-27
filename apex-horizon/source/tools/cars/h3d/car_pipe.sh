#!/bin/bash
# car_pipe.sh cXX [glow h,w]  : colour -> bake -> fit into the game
c=$1; g=$2
cd /home/user
CAP=${CAP:-0} timeout 1800 hvenv/bin/python -I scripts3d/colorize.py h3dwork/${c}_shape.glb h3dwork/${c}_col.ply h3dwork/${c}_v1.png h3dwork/${c}_v4.png h3dwork/${c}_v2.png h3dwork/${c}_v5.png > h3dwork/${c}_col.log 2>&1 || { echo COLFAIL; exit 1; }
timeout 1500 /home/user/bvenv/bin/python scripts3d/bake_vc.py h3dwork/${c}_col.ply h3dwork/${c}_raw.glb 2048 "$g" 110000 > h3dwork/${c}_bake.log 2>&1 || { echo BAKEFAIL; exit 1; }
cd /home/claude/apex-horizon && timeout 1500 /home/user/bvenv/bin/python tools/cars/build_trellis.py $c /home/user/h3dwork/${c}_raw.glb --yaw 180 > /home/user/h3dwork/${c}_fit.log 2>&1 || { echo FITFAIL; exit 1; }
grep EXPORTED /home/user/h3dwork/${c}_fit.log
