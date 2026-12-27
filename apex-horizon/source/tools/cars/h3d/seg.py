import sys, torch, numpy as np
from PIL import Image
from transformers import SamModel, SamProcessor
torch.set_num_threads(4)
sp = SamProcessor.from_pretrained("facebook/sam-vit-base")
sm = SamModel.from_pretrained("facebook/sam-vit-base").eval()
a = sys.argv[1:]
for j in range(0, len(a), 3):
    inp, out, box = a[j], a[j+1], [float(v) for v in a[j+2].split(',')]
    im = Image.open(inp).convert('RGB')
    with torch.no_grad():
        s = sp(im, input_boxes=[[box]], return_tensors='pt')
        so = sm(**s, multimask_output=True)
        masks = sp.image_processor.post_process_masks(so.pred_masks, s['original_sizes'], s['reshaped_input_sizes'])[0][0]
        sc = so.iou_scores[0,0]
        k = int(sc.argmax()); m = masks[k].numpy()
    rgba = np.dstack([np.array(im), (m*255).astype(np.uint8)])
    Image.fromarray(rgba).save(out)
    print(out, sc.tolist(), round(float(m.mean()),3))
