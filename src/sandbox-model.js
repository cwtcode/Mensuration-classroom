const solidDimensions = {
 width: 'Width', length: 'Length', height: 'Perpendicular height', edge: 'Edge length',
 radius: 'Radius', lower: 'Base radius', upper: 'Top radius'
};

const solidTypes = {
 cone: {name:'Cone', dimensions:{radius:5,height:12}},
 cuboid: {name:'Cuboid', dimensions:{length:8,width:5,height:4}},
 cube: {name:'Cube', dimensions:{edge:6}},
 cylinder: {name:'Cylinder', dimensions:{radius:4,height:9}},
 pyramid: {name:'Rectangular pyramid', dimensions:{length:8,width:6,height:7}},
 sphere: {name:'Sphere', dimensions:{radius:6}},
 hemisphere: {name:'Hemisphere', dimensions:{radius:6}},
 frustum: {name:'Conical frustum', dimensions:{lower:6,upper:3,height:4}}
};

const solidNumber = value => Number(value.toPrecision(6)).toString();
const solidLength = value => Number.isFinite(value) && value > 0;

function frustumMeasures(R,r,h){
 const radiusDifference=R-r;
 const tipHeight=h*(r/radiusDifference);
 const fullHeight=h+tipHeight;
 const bandSlant=Math.hypot(h,radiusDifference);
 const tipSlant=Math.hypot(tipHeight,r);
 const fullSlant=Math.hypot(fullHeight,R);
 const volumeCoefficient=h*(R*R+R*r+r*r)/3;
 const surfaceCoefficient=R*R+r*r+(R+r)*bandSlant;
 const show=(symbol,value,unit)=>{
  if(!Number.isFinite(value))return '';
  const shown=solidNumber(value);
  return symbol+(Number(shown)===value?' = ':' ≈ ')+shown+unit+'.';
 };
 const fullVolume=R*R*(fullHeight/3), tipVolume=r*r*(tipHeight/3);
 const heights=[
  'Let x be the tip height. The parallel cut gives similar right triangles, so x/(x + '+h+') = '+r+'/'+R+'.',
  'Solve for the tip height: x = ('+r+' × '+h+') ÷ ('+R+' − '+r+'). '+show('x',tipHeight,' cm'),
  'The whole cone height is H = x + '+h+'. '+show('H',fullHeight,' cm')
 ];
 return [
  {
   value:Math.PI*volumeCoefficient, piCoefficient:volumeCoefficient,
   steps:[...heights,
    'Use ⅓π × radius² × perpendicular height for each cone. '+show('Whole cone',fullVolume,'π cm³')+' '+show('Tip',tipVolume,'π cm³'),
    'Subtract the tip volume from the whole cone volume: ⅓π × '+R+'² × H − ⅓π × '+r+'² × x.']
  },
  {
   value:Math.PI*surfaceCoefficient, piCoefficient:surfaceCoefficient,
   steps:[...heights,
    'Use Pythagoras for the two slant heights. L = √('+R+'² + H²) and ℓ = √('+r+'² + x²). '+show('L',fullSlant,' cm')+' '+show('ℓ',tipSlant,' cm'),
    'Subtract the tip’s curved area from the whole cone’s curved area: π × '+R+' × L − π × '+r+' × ℓ. '+show('Whole cone',R*fullSlant,'π cm²')+' '+show('Tip',r*tipSlant,'π cm²'),
    'Add the two circular ends: π × '+R+'² + π × '+r+'². '+show('Both ends',R*R+r*r,'π cm²')]
  }
 ];
}

function solidMeasures(type, {length:L,width:W,height:h,edge:a,radius:r,lower:R,upper:t}) {
 const pi = Math.PI, slant = Math.hypot(h,r), coneBase = pi*r*r;
 const measure = (value, formula, substitution) => ({value,formula,substitution});
 switch (type) {
 case 'cube':
  return [measure(a**3,'a³',a+'³'), measure(6*a*a,'6a²','6 × '+a+'²')];
 case 'cuboid':
  return [measure(L*W*h,'lwh',L+' × '+W+' × '+h),
    measure(2*(L*W+L*h+W*h),'2(lw + lh + wh)','2 × ('+L+' × '+W+' + '+L+' × '+h+' + '+W+' × '+h+')')];
 case 'cylinder':
  return [measure(coneBase*h,'πr²h','π × '+r+'² × '+h),
    measure(2*coneBase+2*pi*r*h,'2πr² + 2πrh','2π × '+r+'² + 2π × '+r+' × '+h)];
 case 'cone':
  return [measure(coneBase*h/3,'⅓πr²h','π × '+r+'² × '+h+' ÷ 3'),
    measure(coneBase+pi*r*slant,'πr² + πrℓ','π × '+r+'² + π × '+r+' × √('+r+'² + '+h+'²)')];
 case 'sphere':
  return [measure(4/3*coneBase*r,'⁴⁄₃πr³','4 × π × '+r+'³ ÷ 3'), measure(4*coneBase,'4πr²','4π × '+r+'²')];
 case 'hemisphere':
  return [measure(2/3*coneBase*r,'⅔πr³','2 × π × '+r+'³ ÷ 3'),
    measure(3*coneBase,'2πr² + πr²','2π × '+r+'² + π × '+r+'²')];
 case 'pyramid': {
  const sL = Math.hypot(h,W/2), sW = Math.hypot(h,L/2);
  return [measure(L*W*h/3,'⅓lwh',L+' × '+W+' × '+h+' ÷ 3'),
    measure(L*W+L*sL+W*sW,'lw + lℓ₁ + wℓ₂',L+' × '+W+' + '+L+' × √('+h+'² + ('+W+' ÷ 2)²) + '+W+' × √('+h+'² + ('+L+' ÷ 2)²)')];
 }
 case 'frustum':
  return frustumMeasures(R,t,h);
 }
}

function solidSlantHint(type, {length,width,height,radius}) {
 if(type==='cone') return 'Slant height ℓ = √('+radius+'² + '+height+'²) ≈ '+solidNumber(Math.hypot(radius,height))+' cm.';
 if(type==='pyramid') return 'Face slant heights ℓ₁ = √('+height+'² + ('+width+' ÷ 2)²) ≈ '+solidNumber(Math.hypot(height,width/2))+
   ' cm and ℓ₂ = √('+height+'² + ('+length+' ÷ 2)²) ≈ '+solidNumber(Math.hypot(height,length/2))+' cm.';
 return '';
}

function solidAnswer(input) {
 const raw=input.trim().toLowerCase();
 if(raw==='')return NaN;
 const number='[+-]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)(?:e[+-]?[0-9]+)?';
 if(new RegExp('^'+number+'$').test(raw))return Number(raw);
 const pi=raw.match(new RegExp('^(?:('+number+')(?:\\s*\\/\\s*('+number+'))?\\s*[×*]?\\s*)?(?:π|pi)$'));
 return pi ? Math.PI*Number(pi[1]??1)/Number(pi[2]??1) : NaN;
}

function solidAnswerMatches(input, expected) {
 if(!Number.isFinite(input)||input<=0)return false;
 const tolerance=expected*1e-9;
 if(Math.abs(input-expected)<=tolerance)return true;
 return [3,4,5,6,7,8,9].some(digits=>Math.abs(input-Number(expected.toPrecision(digits)))<=tolerance);
}

function solidBox(length,width,height,pointed) {
 const x=length/2, z=width/2, y=height/2;
 const base=[[-x,-y,-z],[x,-y,-z],[x,-y,z],[-x,-y,z]];
 const top=pointed?[[0,y,0]]:base.map(([px,,pz])=>[px,y,pz]);
 const faces=[base];
 base.forEach((vertex,i)=>{
  const next=(i+1)%4;
  faces.push(pointed?[vertex,base[next],top[0]]:[vertex,base[next],top[next],top[i]]);
 });
 if(!pointed)faces.push(top);
 return faces;
}

function solidRings(levels) {
 const segments=40;
 const rings=levels.map(([radius,y])=>Array.from({length:segments},(_,i)=>{
  const angle=i*2*Math.PI/segments;
  return [radius*Math.cos(angle),y,radius*Math.sin(angle)];
 }));
 const faces=[];
 for(let j=1;j<rings.length;j++){
  for(let i=0;i<segments;i++){
   const next=(i+1)%segments;
   const bottom=rings[j-1], top=rings[j];
   if(levels[j-1][0]===0)faces.push([bottom[i],top[next],top[i]]);
   else if(levels[j][0]===0)faces.push([bottom[i],bottom[next],top[i]]);
   else faces.push([bottom[i],bottom[next],top[next],top[i]]);
  }
 }
 if(levels[0][0]>0)faces.push(rings[0]);
 if(levels.at(-1)[0]>0)faces.push(rings.at(-1));
 return faces;
}

function solidShape(type, {length,width,height,edge,radius,lower,upper}) {
 const box=['cube','cuboid','pyramid'].includes(type);
 const round=['sphere','hemisphere'].includes(type);
 if(type==='cube')length=width=height=edge;
 if(type==='frustum')radius=lower;
 if(round)height=radius*(type==='sphere'?2:1);
 const size=box?Math.max(length,width,height):Math.max(radius*2,height);
 const gap=size*.14, y=height/2;
 const guide=(value, symbol, from, to)=>({label:symbol+' = '+value+' cm',from,to});
 if(box){
  const x=length/2, z=width/2;
  const guides=[guide(length,type==='cube'?'a':'l',[-x,-y-gap,z],[x,-y-gap,z])];
  if(type!=='cube'){
   guides.push(guide(width,'w',[-x-gap,-y-gap,-z],[-x-gap,-y-gap,z]),
     guide(height,'h',[x+gap,-y,z],[x+gap,y,z]));
  }
  return {faces:solidBox(length,width,height,type==='pyramid'),guides,size,box};
 }
 const guides=[];
 if(round){
  const count=type==='sphere'?18:9;
  const start=type==='sphere'?-Math.PI/2:0;
  const levels=Array.from({length:count+1},(_,i)=>{
   const theta=start+(Math.PI/2-start)*i/count;
   return [i===count||(type==='sphere'&&i===0)?0:radius*Math.cos(theta),
     radius*Math.sin(theta)-(type==='hemisphere'?radius/2:0)];
  });
  guides.push(guide(radius,'r',[0,-y-gap,0],[radius,-y-gap,0]));
  return {faces:solidRings(levels),guides,size,box};
 }
 guides.push(guide(radius,type==='frustum'?'R':'r',[0,-y-gap,0],[radius,-y-gap,0]),
   guide(height,'h',[radius+gap,-y,0],[radius+gap,y,0]));
 if(type==='frustum')guides.push(guide(upper,'r',[0,y+gap,0],[upper,y+gap,0]));
 return {faces:solidRings([[radius,-y],[type==='cone'?0:type==='frustum'?upper:radius,y]]),guides,size,box};
}
