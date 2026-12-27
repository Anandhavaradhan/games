# Car bodies from the concept pictures (Hunyuan3D-2 mini, run on CPU)

1. `seg.py` cuts each car out of its concept pictures with SAM (box prompts, set by hand per picture).
2. `h3d_run.py` makes a 3D shape from the front three-quarter cut-out (Hunyuan3D-2 mini; `fullf` = 30 steps
   with the FlashVDM decoder, about 5 minutes per car on 4 CPU cores). Code from the official
   tencent/Hunyuan3D-2 Hugging Face Space (hy3dgen/shapegen), Tencent Hunyuan 3D 2.0 Community License.
3. `colorize.py` finds each picture's camera by matching silhouettes, then paints every spot of the body
   from the single best picture of it (or of its mirror twin), weighted by how squarely and how large
   the picture shows it.
4. `bake_vc.py` (Blender) decimates, unwraps and bakes the colours to a 2K texture (optional glow map).
5. `../build_trellis.py cXX raw.glb --yaw 180` fits the body to the game car: wheels, scale, lamps.
