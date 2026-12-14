const ink='#285959', teal='#318c84', sea='#79c4b6', pale='#c9e5d8', rose='#ce6b39', amber='#ec9b64', gray='#6c8980';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pts=a=>a.map(p=>p.map(n=>Math.round(n*10)/10).join(',')).join(' ');
const poly=(a,fill=pale,stroke=ink,more='')=>'<polygon points="'+pts(a)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.8" stroke-linejoin="round" '+more+'/>';
const path=(d,fill='none',stroke=ink,w=2,more='')=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" '+more+'/>';
const line=(a,b,col=ink,w=2,dash='')=>path('M'+a+' L'+b,'none',col,w,dash?'stroke-dasharray="'+dash+'"':'');
const ell=(x,y,rx,ry,fill=pale,stroke=ink)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.8"/>';
const dot=(p,c=rose,r=5)=>ell(...p,r,r,c,'#fff9ed');
const lab=(x,y,t,col=ink,anchor='middle',size=15)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+size+'" font-weight="600" fill="'+col+'" font-family="Arial,sans-serif" paint-order="stroke" stroke="#f5f6e9" stroke-width="4" stroke-linejoin="round">'+esc(t)+'</text>';
const group=(s,tr)=>'<g transform="'+tr+'">'+s+'</g>';
const proj=(x,y,z)=>[244+x*.90-y*.78,213+x*.30+y*.38-z];
function cubeArt(n=3,grids=true){const a=83,point=(x,y,z)=>proj((x-.5)*a*1.5,(y-.5)*a*1.5,z*a*1.3);
 const face=(p,c)=>poly(p.map(v=>point(...v)),c);
 let s=face([[0,0,1],[1,0,1],[1,1,1],[0,1,1]],'#cde6d8')+face([[1,0,0],[1,1,0],[1,1,1],[1,0,1]],'#7ebdb1')+face([[1,1,0],[0,1,0],[0,1,1],[1,1,1]],'#afd6c8');
 if(grids)for(let i=1;i<n;i++){let t=i/n;for(let [u,v] of [[[t,0,1],[t,1,1]],[[0,t,1],[1,t,1]],[[1,t,0],[1,t,1]],[[t,1,0],[t,1,1]],[[1,0,t],[1,1,t]],[[0,1,t],[1,1,t]]])s+=line(point(...u),point(...v),'#528e85',1.3)}
 return s}
function pyrArt(key,v=0,why=false){let root=key==='oblique'?Number(v):0, xx=root*0.97, z=Math.sqrt(Math.max(100,151**2+76**2-(xx-76)**2));
 const square=key==='regular'||key==='checkpyr',bx=key==='ex4'?87:76,by=key==='ex4'?40.6:square?76:62;
 if(key==='checkpyr')z=2*bx/Math.SQRT2;
 if(key==='ex4')z=5.8*Math.sqrt(25**2-15**2-7**2);
 const base=[[-bx,-by],[bx,-by],[bx,by],[-bx,by]].map(a=>proj(...a,0)),top=proj(xx,0,z),foot=proj(xx,0,0),[a,b,c,d]=base;
 let s=poly([a,b,c,d],'#b2d7c6')+poly([a,b,top],'#d4e8da')+poly([a,d,top],'#c5e2d3')+poly([d,c,top],key==='otherface'?'#f0bb8b':'#a1d0bd')+poly([c,b,top],'#79b7a7');
 s+=line(a,top,gray,1,'4 5')+line(a,d,gray,1,'4 5')+line(a,b,gray,1,'4 5');
 if(['right','regular','checkpyr','ex4','otherface'].includes(key)){
  if(key==='right')s+=line(a,c,ink,1.4,'5 4')+line(b,d,ink,1.4,'5 4')+dot(foot)+lab(foot[0]+10,foot[1]+19,'N');
  if(key==='ex4')s+=line(top,[(c[0]+d[0])/2,(c[1]+d[1])/2],rose,3)+lab(159,250,'30 cm')+lab(328,250,'14 cm')+lab(345,133,'25 cm')+lab(top[0],top[1]-10,'V')+lab(194,242,'M')+lab(c[0]+9,c[1]+3,'B');
  if(key==='checkpyr')s+=lab(157,250,'10 cm')+lab(327,252,'10 cm')+lab(358,135,'10 cm');
  if(key==='right')base.forEach((p,i)=>s+=lab(p[0]+[0,12,3,-12][i],p[1]+[18,3,20,1][i],'ABCD'[i]));
  if(key==='otherface')s+=lab(172,176,'Chosen face');
  return s;
 }
 s+=line(top,foot,rose,3.2,'6 6')+path('M'+[foot[0],foot[1]-13]+'l12,4v13','none',rose,2.3)+dot(top,ink,4);
 if(key==='two')s+=line(proj(xx-53,0,0),proj(xx+54,0,0),rose,2)+line(proj(xx,-52,0),proj(xx,52,0),rose,2)+path('M'+[foot[0],foot[1]-13]+'l-10,5v13','none',rose,2);
 if(key==='oblique')s+=line(top,c,teal,3)+dot(top,rose,7)+lab(top[0]-12,top[1]-9,'Tip',ink,'end');
 if(key==='projection'){
 [d,foot,c].forEach((p,i)=>{const selected=typeof answer!=='undefined'&&answer===String(i+1);s+='<g class="hotspot" role="button" tabindex="0" aria-label="Point '+(i+1)+'" data-point="'+(i+1)+'">'+ell(...p,23,23,'transparent','none')+ell(...p,12,12,selected?ink:i===1?rose:'#f1f5e9','white')+'<text x="'+p[0]+'" y="'+(p[1]+4.5)+'" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="13" fill="'+(selected||i===1?'white':ink)+'">'+(i+1)+'</text></g>'});
 }else {s+=dot(foot)+lab(foot[0]+12,(top[1]+foot[1])/2,why?'Drop':'Height',rose,'start')}
 return s}
function coneArt(key,v=0,why=false){let cx=230,cy=209,ap=[key==='leancone'?294:cx,55],side=[320,cy],foot=[ap[0],cy];let s=ell(cx,cy,90,25,'#cbe4d5')+path('M140 209 L'+ap+' L320 209 A90 25 0 0 1 140 209 Z','url(#wash)')+path('M140 209 A90 25 0 0 1 320 209','none',gray,1.4,'stroke-dasharray="4 5"');
 const hi=key==='coneheight'||key==='leancone',ra=key==='radius',sl=key==='slant';
 if(['triangle','tri34','ex5','checkcone','cone'].includes(key))s+=poly([ap,foot,side],'#c5ddc9aa');
 s+=line(ap,foot,hi?rose:gray,hi?4:1.8,'5 5')+line(foot,side,ra?rose:ink,ra?4:1.7)+line(ap,side,sl?rose:ink,sl?4:1.9)+path('M'+[foot[0],cy-12]+'h12v12','none',ink,1.8)+dot(foot,ink,3.3);
 if(!why){if(ra)s+=lab(266,236,'Radius',rose);if(hi)s+=lab(ap[0]-12,143,'Height',rose,'end');if(sl)s+=lab(305,132,'Slant height',rose,'start');
 if(key==='tri34')s+=lab(219,146,'4 cm',ink,'end')+lab(276,234,'3 cm');if(key==='ex5'||key==='checkcone')s+=lab(232,256,key==='ex5'?'Diameter 5 cm':'Diameter 18 cm')+lab(308,140,key==='ex5'?'12 cm':'15 cm',ink,'start')}
 return s}
function sectorArt(key,why){
 let sector=path('M160 65 L64.74 120 A110 110 0 0 0 255.26 120 Z','#a4d4c0')+path('M64.74 120 A110 110 0 0 0 255.26 120','none',rose,4)+line([160,65],[255.26,120],teal,3)+dot([160,65],ink,4);
 let disc=ell(354,157,36.67,36.67,'#e8c5a5',rose)+line([354,157],[390.67,157],teal,2)+dot([354,157],ink,3);
 let s=sector+disc+path('M260 157Q284 177 312 159','none',gray,1.5,'stroke-dasharray="4 5"');
 if(!why){s+=lab(158,204,'Sector arc',rose)+lab(354,218,'Base rim',rose)+lab(241,77,key==='sector'?'Sector radius':'Straight edge',teal);
 if(key==='arc3')s+=lab(353,246,'Radius 3 cm');}
 return s}
function sphereArt(key,why){let s='';
 if(key==='fourdiscs'){for(let i=0;i<4;i++)s+=ell(110+i*83,155,34,34,i===0?'#e9b18b':'#aed6bd');return s}
 if(key==='capsule')return path('M147 100 H320 A54 54 0 0 1 320 208 H147 A54 54 0 0 1 147 100Z','url(#orb)')+ell(147,154,11,54,'none',gray)+ell(320,154,11,54,'none',gray)+lab(228,246,'Diameter 4 mm');
 if(key==='snow'||key==='twoorbs')return ell(key==='snow'?230:150,key==='snow'?92:156,38,38,'url(#orb)')+ell(key==='snow'?230:310,key==='snow'?184:156,55,55,'url(#orb)');
 if(key==='hemi'||key==='hemiswitch'||key==='ice'){
 s=path('M130 160 A100 100 0 0 1 330 160 A100 24 0 0 1 130 160Z','url(#orb)');
 if(key==='ice')s+=path('M130 160 Q230 203 330 160 L230 276Z','#dbad7a')+lab(352,215,'10 cm')+lab(270,151,'6 cm');
 else if(key!=='hemiswitch'||uiValue)s+=ell(230,160,100,24,'#ead2ac',rose);else s+=path('M130 160 A100 24 0 0 0 330 160','none',ink);
 return s}
 if(key==='shares'){s=path('M162 75v148a68 18 0 0 0 136 0V75Z','#d2dfcf')+path('M162 125v98a68 18 0 0 0 136 0v-98Z','#8abfa8');for(let y of [75,124,174])s+=ell(230,y,68,17,'none',ink);return s}
 if(key==='spherein')s+=path('M149 76v158a81 18 0 0 0 162 0V76Z','#d2e5d955')+ell(230,76,81,17,'none',gray);
 s+=ell(230,155,79,79,'url(#orb)')+path('M151 155 A79 21 0 0 0 309 155','none','#4b968c',1.5)+path('M151 155 A79 21 0 0 1 309 155','none','#729c91',1.2,'stroke-dasharray="5 5"');
 if(key==='shell')s+='<g class="peel">'+path('M230 76 A79 79 0 0 1 277 218 Q323 116 230 76Z','#e7ab7c',rose)+'</g>';
 if(key==='spherein')s+=line([230,155],[309,155],rose,3)+ell(230,233,81,17,'none',gray);
 return s}
function cutArt(key,v,why){let apex=[230,47],y=key==='cut'?Number(v||125):114,rad=(y-47)*.55,b=104,cx=230,bottom=235;
 let s=path('M126 235 L230 47 L334 235','none',gray,1.5,'stroke-dasharray="5 4"');
 s+=path('M'+[cx-rad,y]+' L126 235 A104 25 0 0 0 334 235 L'+[cx+rad,y]+'Z',key==='cutskin'?'#e2b284':'url(#wash)')+ell(cx,y,rad,rad*.24,'#ead5b2',rose);
 s+='<g class="'+(why?'lift':'')+'">'+path('M'+[cx-rad,y-6]+' L230 41 L'+[cx+rad,y-6]+' A'+rad+' '+rad*.24+' 0 0 1 '+[cx-rad,y-6]+'Z','#c2d9c6',gray)+'</g>';
 if(!why&&['checkcut','cutfixed','pudding','cutskin'].includes(key)){
 const labels={checkcut:['Q · h','R · 2h'],cutfixed:['2 cm','4 cm'],pudding:['Radius 2 cm','Height 4.5 cm'],cutskin:['Small skin','Remaining band']}[key];s+=lab(298,90,labels[0],ink,'start')+lab(330,193,labels[1],ink,'start')}
 return s}
function frustumTriangles(){
 const apex=[145,40], cutCentre=[145,85], cutRim=[175,85];
 const baseCentre=[145,220], baseRim=[265,220];
 return poly([cutCentre,cutRim,baseRim,baseCentre],'#add0ba')+
  poly([apex,cutCentre,cutRim],'#f0d6b5')+
  path('M145 73h12v12m-12 123h12v12','none',rose,1.6)+
  line([126,40],[126,85],gray,1.3)+line([126,85],[126,220],gray,1.3)+
  [40,85,220].map(y=>line([120,y],[132,y],gray,1.3)).join('')+
  lab(110,65,'x cm',ink,'end')+lab(110,157,'9 cm',ink,'end')+
  lab(181,104,'2 cm',ink,'start')+lab(205,244,'8 cm',ink);
}
function artwork(key,v=0,why=false){
 let s='',name=picNames[key]||'Solid geometry';
 if(['projection','height','two','oblique','right','regular','ex4','checkpyr','otherface'].includes(key))s=pyrArt(key,v,why);
 else if(['cone','coneheight','radius','slant','triangle','tri34','ex5','checkcone','leancone'].includes(key))s=coneArt(key,v,why);
 else if(['sector','arc','arc3','conenet','include'].includes(key))s=sectorArt(key,why);
 else if(['sphere','spherein','shell','fourdiscs','hemi','hemiswitch','capsule','shares','snow','twoorbs','ice'].includes(key))s=sphereArt(key,why);
 else if(['cut','cutfixed','cutskin','checkcut','pudding','bucket'].includes(key))s=cutArt(key,v,why);
 else if(key==='frustumTriangles')s=frustumTriangles();
 else if(key==='thirdstacks'){for(let j=0;j<2;j++){let x=113+j*137;for(let i=0;i<3;i++){let y=107+i*38;s+=poly([[x,y],[x+94,y],[x+94,y+38],[x,y+38]],i===0?'#e2e9da':'#9dc9b0')}s+=lab(x+47,248,'One stack')}}
 else if(key==='ex18')s=poly([[122,224],[233,253],[339,214],[228,189]],pale)+poly([[122,224],[233,253],[231,121],[193,111]],'#9ac9b7')+poly([[233,253],[339,214],[267,107],[231,121]],'#72b3a4')+poly([[193,111],[231,121],[267,107],[228,97]],'#ebc39a')+path('M122 224L228 48L339 214M233 253L228 48','none',gray,1.5,'stroke-dasharray="4 4"')+lab(173,258,'12 m')+lab(254,136,'4 m')+lab(292,88,'3 m')+lab(344,178,'6 m');
 else if(key==='pnet'||key==='frnet'){
 let a=[[186,109],[269,109],[269,179],[186,179]];s=poly(a,'#efd0a8',rose);
 let out=key==='pnet'?[[[228,37]],[[351,144]],[[228,252]],[[105,144]]]:[[[203,62],[250,62]],[[315,125],[315,163]],[[249,224],[205,224]],[[143,163],[143,125]]];
 for(let i=0;i<4;i++)s+=poly([a[i],...out[i],a[(i+1)%4]],i%2?'#8dbfb1':'#badbc9');
 if(key==='frnet')s+=poly([[202,62],[250,62],[250,22],[202,22]],'#e4bf95');
 }else if(key==='cube'||key==='cubeletters'||key.startsWith('blocks')){s=cubeArt(key==='blocks'?Number(v||2):3);if(!why&&['cube','cubeletters'].includes(key))s+=lab(333,250,key==='cube'?'3 cm':'Edge a');}
 else if(key==='split'){
 let P=(x,y,z)=>proj((x-.5)*92,(y-.5)*92,(z+.1)*98),tip=P(0,0,1);
 let face=[[[0,0,0],[1,0,0],[1,1,0],[0,1,0]],[[1,0,0],[1,0,1],[1,1,1],[1,1,0]],[[0,1,0],[1,1,0],[1,1,1],[0,1,1]]];
 for(let i of [0,1,2]){let f=face[i].map(p=>P(...p)),colors=[['#e1a57b','#efc8a3'],['#8ac3ae','#b8d8c4'],['#91c7cb','#c3dee0']][i];let dirs=[[0,35],[53,-17],[-54,-12]][i];
 let part=poly(f,colors[0]);for(let j=0;j<4;j++)part+=poly([tip,f[j],f[(j+1)%4]],colors[j%2]);part+=poly(f,colors[0],ink,'opacity=".68"');s+='<g>'+part+'<animateTransform attributeName="transform" type="translate" values="0 0;'+dirs.join(' ')+';'+dirs.join(' ')+';0 0" keyTimes="0;0.38;0.75;1" dur="7s" repeatCount="indefinite"/></g>'}
 }else if(key==='pour'){s=group(coneArt('cone'), 'translate(35 12) scale(.52) rotate(22 230 130)')+path('M221 112V225a65 18 0 0 0 130 0V112Z','#d5e5d9')+'<g clip-path="url(#tank)"><rect x="220" y="112" width="132" height="150" fill="#8bc6ba"><animate attributeName="y" values="235;195;155;112;112" calcMode="discrete" dur="6s" repeatCount="indefinite"/></rect></g>'+ell(286,112,65,17,'none',ink);for(let i=1;i<=2;i++)s+=line([222,112+i*38],[350,112+i*38],gray,1,'4 5');s+=path('M159 120Q195 95 237 152','none',rose,2.5,'class="flow" stroke-dasharray="5 5"');
 }else if(key==='many'){let n=[4,8,16,48][Number(v)||0];for(let i=0;i<n;i++){let a=2*Math.PI*i/n,b=a+2*Math.PI/n,p=t=>[230+100*Math.cos(t),208+30*Math.sin(t)];s+=poly([[230,52],p(a),p(b)],i<n/2?'#a9d2bd':'#c7dfcf',n>16?'#78ab9c':ink)}}
 else if(key.startsWith('slice')){let n=key==='slice5'?5:key==='slice6'?6:key==='slicec'?44:4;for(let [i,y] of [213,167,125,88].entries()){let r=105-i*23;s+=poly(Array.from({length:n},(_,j)=>[230+r*Math.cos(j*2*Math.PI/n+.4),y+r*.34*Math.sin(j*2*Math.PI/n+.4)]),i===2?'#e9b287':'#add3be')}s+=path('M129 226L230 43L335 226','none',gray,1.4,'stroke-dasharray="5 5"')}
 else if(key==='fan'){s=sectorArt('sector',true);s=group(s,'translate(-10 25) scale(.66)');for(let i=0;i<12;i++){let x=245+i*10;s+=poly([[x,208],[x+10,208],[305+(i-6)*1,90]],i%2?'#92c4b2':'#c4ddc9',teal)}s+=line([245,208],[365,208],rose,4)+path('M206 152h28m-7 -5l7 5-7 5','none',gray,2)}
 else if(key.startsWith('grid')){let n=key==='grid3'?3:Number(v||2),size=133;s+=poly([[87,195],[87+size/n,195],[87+size/n,195-size/n],[87,195-size/n]],'#e6bb91');for(let i=0;i<n;i++)for(let j=0;j<n;j++)s+=poly([[205+i*size/n,62+j*size/n],[205+(i+1)*size/n,62+j*size/n],[205+(i+1)*size/n,62+(j+1)*size/n],[205+i*size/n,62+(j+1)*size/n]],j===0?'#94c7b3':'#c3dfcb');if(!why)s+=lab(270,229,n+' units')}
 else if(key==='circle'||key==='quarter'){s=ell(231,151,82,82,'#c6e2ce');if(key==='quarter')s+=path('M231 151v-82A82 82 0 0 1 313 151Z','#eab78c',rose);s+=line([149,151],[313,151],rose,3)+dot([231,151])+lab(230,251,key==='circle'?'6 cm across':'Quarter turn')}
 else if(key==='cylinder')s=sphereArt('shares',false);
 else if(key==='checktri'){let v=[276,48],a=[126,178],b=[247,178],c=[211,245];s=poly([v,a,c],'#cde2cd')+poly([v,b,c],'#98c6b1')+line(a,b,ink,2,'5 4')+path('M233 178v-11h15M234 178l-5 9h14','none',rose,2)+lab(278,37,'V')+lab(114,184,'A')+lab(260,179,'B')+lab(210,266,'C')}
 else if(key==='trap'){s=poly([[187,77],[266,77],[342,222],[109,222]],'#bfddca')+line([168,115],[285,115],rose,3);for(let [x,y,t] of [[175,71,'P'],[277,71,'Q'],[153,119,'T'],[300,119,'U'],[94,230,'S'],[356,230,'R'],[227,64,'2 cm'],[227,111,'3 cm']])s+=lab(x,y,t)}
 return '<svg class="geometry" viewBox="0 0 460 278" role="'+(key==='projection'?'group':'img')+'" aria-label="'+esc(name)+'"><defs><linearGradient id="wash" x2="1" y2=".3"><stop stop-color="#bfdcca"/><stop offset=".53" stop-color="#a0ccba"/><stop offset="1" stop-color="#6ea99d"/></linearGradient><radialGradient id="orb" cx=".32" cy=".22" r=".87"><stop stop-color="#e1edcf"/><stop offset=".52" stop-color="#a7cfb8"/><stop offset="1" stop-color="#629f93"/></radialGradient><clipPath id="tank"><path d="M221 112v113a65 18 0 0 0 130 0V112Z"/></clipPath></defs>'+s+'</svg>'
}
const picNames={projection:'Projection onto a plane',height:'Perpendicular height',oblique:'Oblique pyramid',two:'Two intersecting base lines',right:'Right rectangular pyramid',regular:'Regular square pyramid',otherface:'A different base plane',split:'Three matching pyramids',cube:'Square layers of a cube',pour:'Three equal pours',slices:'Parallel cross-sections',pnet:'Net of a pyramid',sector:'The unfolded cone',arc:'Matching the curved edges',arc3:'A base rim and its arc',slant:'Slant height',radius:'Radius of the base',coneheight:'Vertical height',many:'From polygon to circle',leancone:'Oblique circular cone',fan:'From sector to narrow strips',conenet:'Net of a closed cone',include:'Closing the cone',spherein:'A ball inside its cylinder',shares:'Equal cylinder shares',shell:'A thin outer shell',hemi:'Half a sphere',hemiswitch:'The circular cut face',grid:'Scaling a square',grid3:'Rows and columns',blocks:'Scaling a cube',blocks3:'Layers of unit cubes',cut:'A parallel cut',frustumTriangles:'Similar right triangles in a cone',cutskin:'The two cone skins',frnet:'Net of a square frustum',fourdiscs:'Disc areas of equal radius',tri34:'Half of an axial section',triangle:'The axial section',ex4:'A rectangular pyramid',ex5:'The ice cream cone',ex18:'Two similar square pyramids',capsule:'Two round ends and a cylinder',checktri:'Triangular pyramid VABC',checkpyr:'Regular pyramid with equal edges',checkcut:'Cone and frustum',circle:'Radius and diameter',quarter:'A quarter circle',cylinder:'A cylinder of equal layers',ice:'The ice cream model',snow:'Two spherical snowballs',trap:'Two trapeziums',bucket:'Open sand bucket',pudding:'Pudding frustum'};
