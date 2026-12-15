// One ray per output pixel. Both projection types use yaw right and pitch down.
function makeViewer(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false})
 if(!gl)return cpuViewer(canvas)
 const prog=gl.createProgram()
 function attach(type,source){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,source);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(prog,shader)
 }
 attach(gl.VERTEX_SHADER,`#version 300 es
 void main(){
  vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  gl_Position=vec4(p,0.,1.);
 }`)
 attach(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 uniform sampler2D pano;
 uniform vec4 view;
 uniform vec3 lens;
 out vec4 color;
 const float pi=3.14159265359;
 void main(){
  vec2 p=(gl_FragCoord.xy-.5*view.xy)/view.z;
  p.y=-p.y;
  float c=cos(lens.x),s=sin(lens.x);
  float z=c-s*p.y, y=s+c*p.y;
  float u=.5+(atan(p.x,z)+view.w)/(2.*pi);
  float d=length(vec2(p.x,z));
  float v=.5+(lens.y>0.?atan(y,d)/pi:y/max(d,0.00001)*lens.z);
  vec2 coord=vec2(u,v);
  vec2 dx=dFdx(coord),dy=dFdy(coord);
  dx.x-=round(dx.x);dy.x-=round(dy.x);
  color=d<2./view.z ? textureLod(pano,coord,0.) : textureGrad(pano,coord,dx,dy);
 }`)
 gl.linkProgram(prog)
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
 gl.useProgram(prog)
 const view=gl.getUniformLocation(prog,'view'),lens=gl.getUniformLocation(prog,'lens')
 const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE)
 let texture
 canvas.addEventListener('webglcontextlost',e=>e.preventDefault())
 canvas.addEventListener('webglcontextrestored',()=>location.reload())
 return {
  set(image){
   let src=image
   if(image.width>limit){
    src=document.createElement('canvas');src.width=limit;src.height=Math.round(limit*image.height/image.width)
    src.getContext('2d').drawImage(image,0,0,src.width,src.height)
   }
   const next=gl.createTexture()
   gl.bindTexture(gl.TEXTURE_2D,next)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)
   gl.generateMipmap(gl.TEXTURE_2D)
   if(gl.getError()!==gl.NO_ERROR){
    gl.deleteTexture(next);gl.bindTexture(gl.TEXTURE_2D,texture||null)
    throw Error('Ошибка загрузки текстуры')
   }
   if(texture)gl.deleteTexture(texture)
   texture=next
  },
  draw(f,yaw,pitch,sphere,ratio){
   gl.viewport(0,0,canvas.width,canvas.height)
   gl.uniform4f(view,canvas.width,canvas.height,f,yaw)
   gl.uniform3f(lens,pitch,sphere?1:0,ratio)
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
 }
}
// Software fallback for computers with graphics acceleration disabled.
function cpuViewer(canvas){
 const ctx=canvas.getContext('2d',{alpha:false})
 let data,w,h
 return {
  software:true,
  set(img){
   const src=document.createElement('canvas')
   w=src.width=Math.min(img.width,8192);h=src.height=Math.round(w*img.height/img.width)
   const context=src.getContext('2d')
   context.drawImage(img,0,0,w,h);data=context.getImageData(0,0,w,h).data
  },
  draw(f,yaw,pitch,sphere,ratio){
   const W=canvas.width,H=canvas.height,frame=ctx.createImageData(W,H),out=frame.data
   const c=Math.cos(pitch),s=Math.sin(pitch),pi=Math.PI
   let i=0
   for(let j=0;j<H;j++){
    const py=(j+.5-H/2)/f,z=c-s*py,y=s+c*py
    for(let k=0;k<W;k++){
     const x=(k+.5-W/2)/f,d=Math.sqrt(x*x+z*z)
     const u=Math.floor((1.5+(Math.atan2(x,z)+yaw)/(2*pi))*w)%w
     const v=Math.floor((.5+(sphere?Math.atan2(y,d)/pi:y/d*ratio))*h)
     const pos=4*(Math.max(0,Math.min(h-1,v))*w+u)
     out[i++]=data[pos];out[i++]=data[pos+1];out[i++]=data[pos+2];out[i++]=255
    }
   }
   ctx.putImageData(frame,0,0)
  }
 }
}
