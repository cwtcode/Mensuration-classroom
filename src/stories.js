// Each cause card has its own geometry. The same pictures play in sequence during explain-back.
const frames={
height:['baseplane','dropfoot','twotest'],pyr:['plaincube','split','onepiece'],pnet:['regular','pnet','netbase'],
tri:['cone','triangle','squares'],cv:['polyfour','polyeight','rounding'],curved:['conewrap','sector','straighten'],ct:['sectoronly','basedisc','conenet'],
sv:['spherein','thirds','shares'],sa:['sphere','shell','shellcompare'],hemi:['roundhalf','cutdisc','hemi'],
ar:['unitrow','grid3','tiles'],vr:['unitrow','layer','blocks3'],fv:['wholecone','cut','bandonly'],fc:['wholecone','skinmark','bandonly'],ft:['trapsides','topface','frnet']
};
function simplePicture(key){
 switch(key){
 case 'baseplane':return poly([[83,177],[237,120],[371,171],[213,239]],pale)+dot([230,67],rose);
 case 'dropfoot':return pyrArt('height',0,true);
 case 'twotest':return pyrArt('two',0,true);
 case 'plaincube':return cubeArt(1,false);
 case 'onepiece':return poly([[126,206],[236,242],[333,199],[222,165]],'#dcb17f')+poly([[222,65],[126,206],[236,242]],'#e9c59b')+poly([[222,65],[236,242],[333,199]],'#d5a479')+line([222,65],[222,165],gray,1.5,'4 5');
 case 'netbase':return poly([[158,111],[289,111],[289,191],[158,191]],'#e8ba8c',rose);
 case 'squares':{let o=[227,178],a=[227,94],b=[290,178];return poly([o,a,b],'#f6f3e2')+poly([a,[143,94],[143,178],o],'#b9dac5')+poly([o,b,[290,241],[227,241]],'#afd4be')+poly([a,[311,31],[374,115],b],'#e7ba91',rose)+path('M227 167h11v11','none',ink)}
 case 'polyfour':case 'polyeight':case 'rounding':return innerArt('many',key==='polyfour'?0:key==='polyeight'?1:3);
 case 'conewrap':case 'wholecone':return coneArt('cone',0,true);
 case 'straighten':{let a='';const rad=100,mid=[215,78],n=16,arc=rad*Math.PI*2/3;for(let k=0;k<n;k++){let t1=(150-120*k/n)*Math.PI/180,t2=(150-120*(k+1)/n)*Math.PI/180;let start=[mid,[mid[0]+rad*Math.cos(t1),mid[1]+rad*Math.sin(t1)],[mid[0]+rad*Math.cos(t2),mid[1]+rad*Math.sin(t2)]],end=[mid,[mid[0]-arc/2+arc*k/n,mid[1]+rad],[mid[0]-arc/2+arc*(k+1)/n,mid[1]+rad]];
 a+='<polygon points="'+pts(start)+'" fill="'+(k%2?'#9ccab3':'#bedbc6')+'" stroke="#548b76" stroke-width="1"><animate attributeName="points" values="'+pts(start)+';'+pts(start)+';'+pts(end)+';'+pts(end)+';'+pts(start)+'" dur="5s" repeatCount="indefinite"/></polygon>'}
 return a}
 case 'sectoronly':return path('M229 61 L125 143 A133 133 0 0 0 333 143Z',pale,teal);
 case 'basedisc':case 'cutdisc':return ell(228,155,87,31,'#e9bd94',rose);
 case 'thirds':return path('M161 84v137a69 19 0 0 0 138 0V84Z','#d6e6d7')+[84,130,175].map(y=>ell(230,y,69,19,'none',teal)).join('');
 case 'shellcompare':return ell(230,155,82,82,'#e8b889',rose)+ell(230,155,72,72,'url(#orb)',teal)+line([302,155],[312,155],rose,3);
 case 'roundhalf':return sphereArt('sphere',true)+path('M151 155A79 21 0 0 0 309 155','none',rose,4);
 case 'unitrow':case 'layer':case 'tiles':{let s='';let rows=key==='unitrow'?1:3;for(let i=0;i<3;i++)for(let j=0;j<rows;j++){let x=166+i*42,y=103+j*32;s+=poly([[x,y],[x+42,y],[x+42,y+32],[x,y+32]],j===0?'#e3b78e':'#add0b9')}return s}
 case 'bandonly':return path('M183 116 L128 218 A102 26 0 0 0 332 218 L277 116Z','#b3d3b9')+ell(230,116,47,13,'#e7be93',rose);
 case 'skinmark':return cutArt('cutskin',125,true);
 case 'trapsides':return poly([[157,112],[283,112],[330,204],[112,204]],'#a8cdb5');
 case 'topface':return poly([[160,136],[230,114],[299,136],[229,161]],'#e7b88a',rose);
 default:return innerArt(key,0);
 }}
function innerArt(key,v){let svg=artwork(key,v,true);return svg.slice(svg.indexOf('</defs>')+7,svg.lastIndexOf('</svg>'))}
function cardPic(r,index){return '<svg class="mini" viewBox="50 20 360 245" aria-hidden="true">'+simplePicture(frames[r.id][index])+'</svg>'}
function storyArt(r,frame=null){
 let base=artwork(r.pic,0,true),end=base.indexOf('</defs>')+7;
 let pictures=frame===null?frames[r.id].map((k,i)=>'<g class="storyframe frame'+i+'">'+simplePicture(k)+'</g>').join(''):simplePicture(frames[r.id][frame]);
 return base.slice(0,end)+pictures+'</svg>'}
function hintPicture(s,tag){let key=stepVisual();if(key==='frustumTriangles')return key;if(tag==='F')return 'hemi';if(tag==='E')return 'cutskin';if(tag==='D')return s.r==='ar'?'grid3':'blocks3';if(tag==='C')return 'sector';if(tag==='B'&&s.r==='ct')return 'conenet';if(tag==='A'&&['tri','pyr','cv','height'].includes(s.r))return ['tri','cv'].includes(s.r)?'coneheight':'two';return key}
function focusOverlay(pic,tag){let point=({projection:[244,213],height:[244,157],two:[244,200],oblique:[249,213],hemi:[230,160],sector:[213,95],conenet:[354,157],grid3:[228,83],blocks3:[245,150],cutskin:[296,170],radius:[276,209],coneheight:[230,151],pnet:[227,144],cut:[230,125],circle:[273,151],shares:[278,180],cube:[269,143],ex4:[195,176],ex5:[275,209]})[pic]||[230,151];
 let [x,y]=point;return '<g aria-label="Hint focus">'+ell(x,y,23,17,'none',rose)+path('M'+[x+45,y-36]+'l-26 23m3-11-3 11 10-1','none',rose,2.7)+'</g>'}
function drawFrame(){let el=$('#drawing');if(!el)return;let s=st(),r=route(),pic=stepVisual(),why=isWhy(s.kind),hinted=draft.hint>=2;
 let shown=hinted?hintPicture(s,draft.tag||errorTag(s,'')):pic;
 let svg=why&&r&&!hinted?storyArt(r):artwork(shown,uiValue,why);
 if(shown==='many'&&s.kind==='question'&&!draft.valueTouched&&!why){let base=artwork('many',0);svg=base.slice(0,base.indexOf('</defs>')+7)+[4,8,16,48].map((n,i)=>'<g class="roundframe" style="animation-delay:-'+((4-i)%4)*2+'s">'+innerArt('many',i)+lab(230,266,(i===3?'Many':n)+' sides')+'</g>').join('')+'</svg>'}
 if(shown==='fan')svg=svg.slice(0,svg.indexOf('</defs>')+7)+simplePicture('straighten')+'</svg>';
 if(!why&&r?.id==='curved'&&((s.kind==='question'&&s.seq>=5)||s.kind==='build')&&shown!=='fan')svg=svg.replace('</svg>',lab(228,258,'Arc length = 2πr   ·   Sector radius = l',ink,'middle',13)+'</svg>');
 if(shown==='hemiswitch'&&!why){let n=uiValue?3:2;svg=svg.replace('</svg>',lab(231,221,(uiValue?'Closed half':'Curved skin')+' · '+n+' disc areas')+lab(231,245,'For radius 1 cm: '+(db.settings.mode==='pi'?n+'π':(Math.PI*n).toPrecision(3))+' cm²',gray,'middle',13)+'</svg>')}
 if(hinted)svg=svg.replace('</svg>',focusOverlay(shown,draft.tag)+'</svg>');
 el.innerHTML=svg;if(matchMedia('(prefers-reduced-motion: reduce)').matches){let drawing=el.querySelector('svg');drawing?.setCurrentTime?.(3);drawing?.pauseAnimations?.()}
}
