// Monotone cubic retiming. Units are normalized chapter progress, Blender
// frame and slope. Hold the apex in slow motion and accelerate on the fall.
const anchors=[[.319,1,0],[.49,10,37],[.59,13,26],[.69,16,45],[.86,33,100]]
export function fluidFrame(progress){
 if(progress<=anchors[0][0])return 1
 for(let i=1;i<anchors.length;i++){
   const [x1,y1,m1]=anchors[i]
   if(progress>x1)continue
   const [x0,y0,m0]=anchors[i-1],span=x1-x0
   const t=(progress-x0)/span,s=1-t
   return y0+(y1-y0)*t*t*(3-2*t)+span*t*s*(m0*s-m1*t)
 }
 return 33
}
