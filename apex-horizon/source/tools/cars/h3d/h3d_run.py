import sys, time, torch
sys.path.insert(0,'/home/user/h3d/src')
from PIL import Image
from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline, FloaterRemover, DegenerateFaceRemover
torch.set_num_threads(4)
inp, out = sys.argv[1], sys.argv[2]
mode = sys.argv[3] if len(sys.argv)>3 else 'turbo'
octree = int(sys.argv[4]) if len(sys.argv)>4 else 256
t=time.time()
sub = 'hunyuan3d-dit-v2-mini-turbo' if mode=='turbo' else 'hunyuan3d-dit-v2-mini'
p = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained('tencent/Hunyuan3D-2mini', subfolder=sub, device='cpu', dtype=torch.float32)
if mode in ('turbo','fullf'):
    p.enable_flashvdm(mc_algo='mc'); p.vae.to(dtype=torch.float32)
print('loaded', time.time()-t, flush=True)
im = Image.open(inp).convert('RGBA')
steps = 5 if mode=='turbo' else 30
mesh = p(image=im, num_inference_steps=steps, octree_resolution=octree, num_chunks=20000, generator=torch.manual_seed(1234), output_type='trimesh')[0]
mesh = FloaterRemover()(mesh); mesh = DegenerateFaceRemover()(mesh)
mesh.export(out)
print('done', time.time()-t, len(mesh.vertices), len(mesh.faces), flush=True)
