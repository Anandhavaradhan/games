shader_type spatial;
render_mode blend_mix, cull_disabled, diffuse_burley, specular_schlick_ggx;
// The same body with real openings where the windows are (the glass is drawn after it by carglass.gdshader).
#define SEE
#include "res://shaders/carskin.gdshaderinc"
