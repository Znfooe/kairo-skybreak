#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 explode;
layout(location=3) in vec3 uv;
uniform mat4 orientation;
uniform vec4 lens;
uniform vec3 offset;
out vec3 vPos,vNormal,local,vUv;
void main(){
  local=point;
  vNormal=mat3(orientation)*normal;
  vUv=uv;
  vPos=mat3(orientation)*(point+explode*lens.y)*lens.x+offset;
  gl_Position=vec4(vPos.xy*3.695,-vPos.z*1.5,4.-vPos.z);
}
