#!/bin/bash
for c in "$@"; do
  HF_HUB_DISABLE_XET=1 timeout 3000 /home/user/hvenv/bin/python -I /home/user/scripts3d/h3d_run.py /home/user/h3dwork/${c}_v1.png /home/user/h3dwork/${c}_shapeHQ.glb ${MODE:-turbo} ${OCT:-256} > /home/user/h3dwork/${c}_shapeHQ.log 2>&1
  echo "$c $(tail -1 /home/user/h3dwork/${c}_shapeHQ.log | cut -c1-80)" >> /home/user/h3dwork/batch.log
done
echo BATCHEND >> /home/user/h3dwork/batch.log
