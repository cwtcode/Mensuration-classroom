const sections=['Before you begin','Heights of solids','Pyramids','Circular cones','Spheres','Similar shapes','Frustums','Chapter review'];
const textbookChapter='Book 3B / Chapter 7';
const chapterOrder=[0,1,2,3,6,4,5,7];
const topicReferences=['Quick Review · p. 7.3','§7.1 · p. 7.7','§7.1 · p. 7.6','§7.2 · p. 7.22','§7.4 · p. 7.42','§7.5 · p. 7.53','§7.3 · p. 7.35','Summary · p. 7.71'];
const glossary=[['projection','投影'],['pyramid','角錐'],['slant edge','斜稜'],['right pyramid','直立角錐'],['oblique pyramid','斜角錐'],['regular pyramid','正角錐'],['slant height','斜高'],['right circular cone','直立圓錐'],['oblique circular cone','斜圓錐'],['sphere','球體'],['centre','球心'],['hemisphere','半球體'],['similar solids','相似立體'],['frustum','平截頭體']];
const routes=[], lessons=sections.map(()=>[]);
// Each tuple holds a single question and the picture used to answer it.
function q(pic,ask,ans,why,opts=null,tag='G'){return {pic,ask,ans:String(ans),why,opts,tag}}
function pick(pic,ask,choices,why,tag){return q(pic,ask,choices[0],why,choices,tag)}
function num(pic,ask,ans,why,tag){return q(pic,ask,ans,why,null,tag)}
const C=(pic,ask,a,b,c,why,tag)=>pick(pic,ask,[a,b,c],why,tag);
function story(id,sec,name,pic,source,steps,cards,reason,concepts,after,lhs,tokens,extra={}){
 const r={id,sec,name,pic,source,steps,cards,reason,concepts,after,lhs,tokens,...extra};routes.push(r);return r
}
const height=story('height',1,'Corresponding height','height','§7.1 · p. 7.7',[
 q('projection','Which point is directly below the tip?','2','The foot is where the perpendicular meets the base.',['1','2','3'],'A'),
 C('height','Which segment measures the height?','Upright segment','Sloping edge','Base edge','The upright segment meets the base at a right angle.','A'),
 num('two','How many intersecting base lines must the upright meet at right angles?',2,'Both lines must pass through the foot.','A'),
 C('oblique','Move the tip sideways. What moves across the base?','Foot of the height','Chosen base','Fixed base corner','The foot follows the tip. The height still meets the base at a right angle.','A'),
 C('otherface','Choose the shaded side as the base. Where must its height end?','On its plane','Always at the old centre','At the highest corner','Each chosen face has its own perpendicular height.','A'),
 C('right','Where do the base diagonals meet in this right rectangular pyramid?','At the foot','At a corner','At the tip','The foot N is equally far from A, B, C and D. Its equal slant edges make each lateral face isosceles.','A'),
 C('regular','Which description fits the side faces of a regular pyramid?','Congruent isosceles triangles','Different rectangles','Four circles','Equal base edges and equal slant edges give matching triangular faces.','A')
],['Choose a base plane','Drop a line from the tip','Test two crossing base lines'],'How do you know the drop measures the height?', [['right angle','perpendicular','square corner','90'],['base','plane','two lines','crossing lines']], 'So the height comes from a perpendicular drop.','height',['perpendicular distance','from the vertex','to the base'],{tag:'A',word:true});
const pyr=story('pyr',2,'Pyramid volume','split','§7.1 · p. 7.9',[
 num('split','How many matching pyramids fit inside this cube?',3,'All three pieces have the same volume.'),
 C('split','What share of the cube is one piece?','One third','One half','All of it','The three equal pieces fill the cube.'),
 num('cube','A cube edge is 3 cm. How many unit squares cover its base?',9,'Three rows of three squares cover the base.'),
 num('cube','How tall is the pyramid with that whole square as its base?',3,'Its opposite tip is one cube edge above the base.','A'),
 C('cubeletters','Call one cube edge a. Which pair of edges covers its square base?','a by a','a by half an edge','a by three edges','The area counts rows and columns of the same edge length.'),
 C('cubeletters','Which length gives the height of one pyramid?','One cube edge, a','Two cube edges','Half an edge','For this cut, base and opposite vertex lie one cube edge apart.','A'),
 C('pour','Watch the three pours. Which container is filled?','Matching cylinder','A half-size cylinder','Two matching cylinders','Three cone measures fill a cylinder of the same base and height.'),
 C('slices','Look towards the tip. What happens to the parallel slices?','They shrink','They stay the same','They get wider','Each slice is a smaller copy of the base.')
],['Start with a cube','Separate equal pyramids','Compare one piece with the whole'],'Why does one pyramid take one equal share?',[['three','3'],['equal','identical','matching','congruent','same'],['cube','whole','fill']], 'So the fraction comes from three equal pieces.','V',['⅓','×','B','×','h'],{tag:'A'});
const pnet=story('pnet',2,'Pyramid surface area','pnet','§7.1 · p. 7.13',[
 C('pnet','Which part of the net closes the bottom?','The rectangle','A triangle','A sloping edge','The rectangle is the base.','B'),
 num('pnet','How many triangles fold up around the base?',4,'Each triangle makes one lateral face.'),
 C('pnet','Which measure covers a triangular face?','Area','Volume','Edge length','A face is a flat region.'),
 C('pnet','What does lateral area count?','All side faces','The base alone','The space inside','Lateral area combines the four triangles.','B'),
 C('pnet','Which face is still missing from the side areas?','The base','A fifth triangle','The tip','A closed pyramid includes its base.','B'),
 C('pnet','How do you combine non-overlapping face areas?','Add','Divide','Subtract','Each face contributes once.')
],['Open the solid','Collect the triangular faces','Include the bottom face'],'Which surfaces does the net collect?',[['side','lateral','triangle'],['base','bottom']], 'So total area comes from covering every face.','total area',['lateral area','+','base area'],{tag:'B',word:true});
const tri=story('tri',3,'The cone triangle','cone','§7.2 · p. 7.23',[
 C('radius','Which length runs from the centre to the rim?','Radius','Height','Slant height','The radius is the centre-to-rim distance.'),
 C('coneheight','Which length drops straight to the base?','Height','Radius','Slant height','The height is perpendicular to the base.','A'),
 C('slant','Which length follows the outside slope?','Slant height','Radius','Upright height','The slant height joins the tip to the rim.','A'),
 C('triangle','Cut through the axis. Which half-section do you see?','Right-angled triangle','Rectangle','Sector','The height meets the radius at a right angle.'),
 num('tri34','The two short legs measure 3 cm and 4 cm. What is the sum of their squares?',25,'Nine square units and sixteen square units make twenty-five.'),
 num('tri34','A square on the slope has area 25 cm². How long is its side?',5,'A 5 cm square has area 25 cm².')
],['Cut through the centre','Find the square corner','Compare the three squares'],'Why can we use the squares on these three lengths?',[['right angle','right triangle','right angled','perpendicular','90'],['height','radius','triangle','legs']], 'So the square relation comes from the right triangle.','l²',['r²','+','h²'],{tag:'A'});
const cv=story('cv',3,'Cone volume','many','§7.2 · p. 7.23',[
 C('many','What happens as more sides are added?','The base looks rounder','The base gets taller','The tip moves','The regular polygon approaches a circle.'),
 C('many','Which earlier solid has one tip and a polygon base?','Pyramid','Prism','Cylinder','A pyramid supplies the earlier volume story.'),
 C('pour','What must match in this cone and cylinder?','Base and height','Only colour','Only slope','The comparison uses the same base and vertical height.','A'),
 num('pour','How many equal cone measures fill the cylinder?',3,'The same one-third share appears again.'),
 C('radius','Which part supplies the circular base size?','Radius','Slant height','Tip','The radius determines the area of the disc.'),
 C('leancone','Tilt the cone with the base and vertical height fixed. What stays equal?','Volume','Slant lengths','Tip position','The volume rule also holds for an oblique cone.','A')
],['Begin with a pyramid','Give its base more sides','Approach a round cone'],'Why does the cone keep the pyramid’s share?',[['pyramid','polygon'],['round','circle','circular','many sides','more sides']], 'So the share comes from the limiting pyramid.','V',['⅓','×','π','×','r²','×','h'],{tag:'A'});
const curved=story('curved',3,'Cone curved surface','sector','§7.2 · p. 7.26',[
 C('sector','Open the curved sheet. What flat shape appears?','Sector','Rectangle','Full disc','The curved skin opens into part of a circle.','C'),
 C('arc','Which edge wraps once around the base?','Curved arc','Straight radius','Fold line','The sector arc matches the base circumference.','C'),
 num('arc3','The base radius is 3 cm. How many π cm long is its rim?',6,'The rim measures six π centimetres.'),
 C('sector','Which cone length becomes the sector radius?','Slant height','Vertical height','Diameter','The radius of the sector runs along the original slope.','C'),
 C('fan','Rearrange narrow sector strips. What makes the long edge of the triangle-like shape?','The sector arc','The cone height','The base area','The narrow strips carry their pieces of arc with them.','C'),
 num('fan','The triangle uses half the arc times its radius. What remains of the factor 2 after halving?',1,'Halving cancels the two in the circumference.')
],['Unroll the skin','Match arc to the rim','Spread the narrow strips'],'How does the opened sheet connect the rim and the slope?',[['arc','rim','circumference'],['slant','slope','sector radius'],['half','triangle','sector','unroll']], 'So the curved area comes from the opened sector.','curved area',['π','×','r','×','l'],{tag:'C'});
const ct=story('ct',3,'Cone total surface','conenet','§7.2 · p. 7.26',[
 C('conenet','Which piece wraps around the cone?','Sector','Disc','Straight line','The sector makes the curved skin.','C'),
 C('conenet','Which piece closes the cone?','Disc','Sector','Arc','The disc closes the base.','B'),
 num('conenet','How many flat bases does a cone have?',1,'Only one disc is needed.','B'),
 C('conenet','An open party hat has no bottom. Which part do you measure?','Curved skin','Base only','Inside space','Only the curved skin is present.'),
 C('include','Close the cone. Which face must you include?','Include the base','Hide the base','Use the tip','The closed solid includes the circular base.','B'),
 C('conenet','Which operation joins the areas of the two pieces?','Add','Subtract','Divide','The two faces cover distinct parts of the surface.')
],['Lay out the curved sheet','Place the base disc','Cover the closed cone'],'Which two parts cover the whole cone?',[['curved','sector','skin','lateral'],['base','disc','bottom','circle']], 'So total area comes from the skin and disc.','total area',['π','×','r','×','l','+','π','×','r²'],{tag:'B'});
const sv=story('sv',4,'Sphere volume','spherein','§7.4 · p. 7.43',[
 C('spherein','Which container just fits the ball?','Cylinder','Cone','Pyramid','The cylinder touches the ball at its top, bottom and middle.'),
 num('spherein','The ball is 3 cm from centre to skin. How tall is its container?',6,'The height spans two radii.'),
 num('spherein','Its base radius is 3 cm. How many π cm² cover the base?',9,'The base covers nine π square centimetres.'),
 num('spherein','Stack that base 6 cm high. How many π cm³ fit?',54,'Each centimetre of height contributes the same base area.'),
 num('shares','Archimedes compared three equal shares. How many belong to the ball?',2,'The ball occupies two thirds of its circumscribing cylinder.'),
 num('shares','The cylinder holds 54π cm³. How many π cm³ are in two shares?',36,'Two shares of eighteen make thirty-six.')
],['Fit the ball in a cylinder','Divide the capacity into thirds','Keep the ball’s two shares'],'How does the cylinder help measure the ball?',[['two thirds','2/3','two of three','two out of three','two shares'],['cylinder','container']], 'So the fraction comes from two cylinder shares.','V',['⁴⁄₃','×','π','×','r³']);
const sa=story('sa',4,'Sphere surface area','shell','§7.4 · p. 7.46',[
 C('shell','Peel the ball. Which part have you lifted?','Outer skin','Centre','Whole volume','The skin covers the outside.'),
 C('shell','Which layer touches the air?','Outermost shell','Central core','Inner shell','The outer layer follows the entire surface.'),
 C('shell','Add a thin coat. Which measure increases slightly?','Radius','Number of centres','Number of faces','The new surface lies a little farther from the centre.'),
 C('shell','Where is the extra material?','In the thin coat','Only at the centre','Along one line','The added volume is spread over the skin.'),
 C('shell','To compare equal thin coats, which ball needs more material?','The larger ball','The smaller ball','Both use the same','The larger ball has more skin to cover.'),
 num('fourdiscs','Compare the skin with discs of the same radius. How many discs match its area?',4,'The exploration relates the whole skin to four circular areas.')
],['Look at the old skin','Add a very thin coat','Compare growth with thickness'],'What does a very thin coat tell us about the skin?',[['shell','coat','layer'],['volume','material','growth','grows'],['surface','skin','area','cover']], 'So the area comes from how a thin coat grows.','surface area',['4','×','π','×','r²'],{tag:'B'});
const hemi=story('hemi',4,'Hemisphere surface','hemi','§7.4 · p. 7.47',[
 C('hemi','Slice a ball through its centre. Which new face appears?','Disc','Square','Sector','The cut makes a circular face.','F'),
 num('fourdiscs','The whole skin matches four discs. How many match half its skin?',2,'Half the skin matches two discs.'),
 num('hemi','How many flat faces close one half-ball?',1,'The cut leaves one flat base.','F'),
 C('hemi','Which part of the Space Museum dome is visible from above?','Curved surface','Bottom disc','Inside volume','A dome shows the curved half of the sphere.'),
 C('hemiswitch','Include the base. Which surface has just been added?','Circular cut face','Second curved skin','Vertical wall','The circular cut face is exposed on a solid hemisphere.','F'),
 num('hemi','Two disc areas cover the skin. Add one for the base. How many now?',3,'The closed half has three disc areas.','F')
],['Halve the round skin','Find the exposed cut','Include the circular face'],'Why is half the skin not the whole surface?',[['base','disc','flat face','cut face','circle','flat side'],['curved','skin','half','also','add','include','exposed']], 'So the extra area comes from the cut face.','total area',['3','×','π','×','r²'],{tag:'F'});
const ar=story('ar',5,'Area scale','grid','§7.5 · p. 7.55',[
 C('grid','Which measurements must match in shape for this comparison?','Corresponding lengths in proportion','Areas must be equal','Colours must be equal','Similar figures have matching angles and proportional corresponding lengths.','D'),
 num('grid3','One side grows from 1 to 3. What is the length scale?',3,'The new side is three times as long.'),
 num('grid3','How many small squares fit along the bottom?',3,'One direction gives three columns.'),
 num('grid3','How many rows fit up the side?',3,'The other direction also grows threefold.'),
 num('grid3','How many unit squares cover the larger face?',9,'Three rows of three cover the face.','D'),
 C('grid','Which measure counts tiles on a face of a similar solid?','Area','Volume','Perimeter','A solid face scales in two directions too.','D')
],['Stretch along the bottom','Stretch up the side','Count the tiles'],'Why does the area scale use the length change twice?',[['two','both','width and height','length and width','rows and columns'],['direction','dimension','side','row','length','width']], 'So the square comes from two directions.','A₁/A₂',['(l₁/l₂)','²'],{tag:'D'});
const vr=story('vr',5,'Volume scale','blocks','§7.5 · p. 7.61',[
 C('blocks','An A380 model matches the aircraft’s shape. Which parts should you compare?','Corresponding lengths','Different parts','Only the mass','A model scale compares like lengths.'),
 num('blocks3','At scale 3, how many cubes fit along one edge?',3,'Each original length now spans three units.'),
 num('blocks3','How many cubes fit in one square layer?',9,'One layer has three rows of three.'),
 num('blocks3','How many such layers stack to the top?',3,'Depth supplies a third direction.'),
 num('blocks3','How many cubes fill the whole stack?',27,'Three layers of nine fill the cube.','D'),
 C('blocks','Flatten the stack to one sheet. Which direction disappears?','Depth','Width','Length','Removing depth changes a solid count to an area count.','D')
],['Build one row','Cover a layer','Stack matching layers'],'Why does volume use the length change three times?',[['three','3','length width and height'],['direction','dimension','length','layer','edge']], 'So the cube power comes from three directions.','V₁/V₂',['(l₁/l₂)','³'],{tag:'D'});
const fv=story('fv',6,'Frustum volume','cut','§7.3 · pp. 7.35–7.37',[
 C('cut','Slide the cutting plane. Which way must it face?','Parallel to the base','Through the tip','Along a side','A parallel cut leaves a smaller similar top.','E'),
 C('cut','Which piece is the frustum?','Lower piece','Pointed top','Entire original','The lower piece remains when the pointed top is removed.','E'),
 num('cutfixed','The top is 2 cm high. The lower piece is 4 cm high. What is the full height?',6,'The full height includes both parts.'),
 num('cutfixed','The small height is 2 cm. How many small heights fit in the whole?',3,'The whole cone has three times the height of the tip.'),
 num('cutfixed','A similar top has one volume unit. The whole is three times as tall. How many units fill it?',27,'The whole cone scales in three directions.','D'),
 num('cutfixed','Remove the one-unit tip. How many units remain?',26,'Only the similar pointed solids use the cube scale directly.','E')
],['Start with the whole solid','Cut off the similar tip','Keep the lower piece'],'How do the two pointed solids give the remaining volume?',[['subtract','take away','remove','minus','less','cut off'],['top','small','tip'],['whole','large','original','full','big']], 'So the difference comes from removing the similar tip.','V',['large volume','−','small volume'],{tag:'E',word:true});
const fc=story('fc',6,'Frustum curved surface','cutskin','§7.3 · p. 7.38',[
 C('cutskin','Which skin belongs to the full cone?','Whole outer sheet','Top disc','Bottom disc','The original curved skin runs from tip to base.','C'),
 C('cutskin','Which part leaves with the pointed tip?','Small curved sheet','Large base','Lower band','The upper cone carries its own skin.','E'),
 C('cutskin','Which measurement follows the large cone’s skin?','Full slant height','Vertical height','Base diameter','Measure from the original tip to the large rim.','C'),
 C('cutskin','Where does the small slant height end?','At the cut rim','At the bottom rim','At the base centre','The two slant lengths start at the same tip.','C'),
 C('cutskin','Which parts are excluded from curved area?','Both flat discs','The curved band','The whole tip','Curved area only covers the side.','B'),
 C('cutskin','Which action leaves only the band?','Remove the small sheet','Add another tip','Double the big sheet','The band is the rest of the original curved sheet.','E')
],['Open the whole curved skin','Mark the tip’s sheet','Remove the smaller sheet'],'How can the two cone skins measure the band?',[['remove','subtract','minus','less','take away'],['small','top','tip'],['large','big','whole','full']], 'So the band comes from the difference of two skins.','curved area',['π','×','r₁','×','l₁','−','π','×','r₂','×','l₂'],{tag:'E'});
const ft=story('ft',6,'Frustum total surface','frnet','§7.3 · pp. 7.37–7.38',[
 C('frnet','Which shape forms a side of a square pyramid frustum?','Trapezium','Triangle','Disc','A parallel cut takes the tip off a triangular face.','B'),
 num('frnet','How many trapeziums surround a square base?',4,'There is one trapezium on each side.'),
 C('frnet','Which face is exposed at the cut?','Upper base','Original tip','Whole triangle','The cut makes a new flat face.','B'),
 C('frnet','Which face closes the other end?','Lower base','Extra trapezium','Triangle','The original base remains.','B'),
 C('cutskin','On a conical frustum, what replaces the trapeziums?','Curved band','Another disc','Sphere','The conical side is a continuous curved surface.'),
 num('frnet','How many bases must a closed frustum include?',2,'Both end faces belong to the closed surface.')
],['Collect the side faces','Find the upper base','Find the lower base'],'What must you count to cover a closed frustum?',[['top','upper','both base','two base'],['bottom','lower','both base','two base'],['side','band','lateral','curved','trapez']], 'So total area comes from the sides and both bases.','total area',['upper base','+','lower base','+','lateral area'],{tag:'B',word:true});
const prep=[
 num('circle','A circle measures 6 cm across its centre. What is its radius in cm?',3,'A radius spans half a diameter.'),
 num('arc3','A circle has radius 3 cm. How many π cm go around its rim?',6,'The rim is π times the diameter.'),
 num('circle','A circle has radius 3 cm. How many π cm² cover its face?',9,'The circular area uses the radius twice.'),
 num('quarter','A sector takes one quarter of a 12π cm rim. How many π cm long is its arc?',3,'A quarter turn takes a quarter of the rim.'),
 num('quarter','The whole circle covers 36π cm². How many π cm² cover a quarter?',9,'The sector takes the same fraction of the area.'),
 num('cube','A prism has base area 9 cm² and height 3 cm. What is its volume in cm³?',27,'Stacking equal layers fills a prism.'),
 num('cylinder','A cylinder has base area 9π cm² and height 6 cm. How many π cm³ fit?',54,'Every horizontal layer has the same area.')
];
const practice={
height:[C('oblique','The tip leans outside the base. Which line still measures height?','Perpendicular to the base plane','Longest slant edge','Nearest side edge','Extend the base plane if the foot falls outside the face.','A')],
pyr:[...['square','pentagonal','hexagonal','circular'].map((shape,i)=>C(['slices','slice5','slice6','slicec'][i],'Why does the one-third share still work with a '+shape+' base?','Parallel slices shrink in the same proportions','The base always has three sides','Every slice has the same area','Match the base area and height to a cube-piece pyramid. At every level, both slice areas shrink by the same squared length scale. The volume share stays the same.','D')),
 C('regular','Someone counts three sides to explain the fraction. Which picture detail challenges this?','Four side faces with the same share','Three side faces','A circular rim','The fraction survives a change in the number of faces. The similar slices explain the transfer.')],
pnet:[num('ex4','Example 4. A 30 cm edge is halved. How long is the half in cm?',15,'The slant height of the isosceles face bisects the edge.'),
 num('ex4','A slant edge is 25 cm. The half-edge is 15 cm. Find face height VM in cm.',20,'The right triangle has hypotenuse 25 and one leg 15.','A'),
 num('ex4','The other half-edge is 7 cm. Find that face height in cm.',24,'The other pair of triangles has a different face height.'),
 num('ex4','The two face pairs cover 600 and 336 cm². The base is 30 by 14 cm. Find total area in cm².',1356,'Add the four triangles and the 420 cm² base.','B')],
tri:[num('ex5','Example 5. The cone is 5 cm across. What is its radius in cm?',2.5,'The radius reaches halfway across.'),
 num('ex5','The slope is 12 cm. The radius is 2.5 cm. Find the upright height in cm to 3 significant figures.',11.7,'Remove the square on the radius from the square on the slope, then take the square root.','A')],
cv:[num('ex5','Example 5. Use radius 2.5 cm and height √137.75 cm. Find volume to the nearest cm³.',77,'Use the vertical height with the circular base.')],
curved:[C('sector','Roll the sector back up. Which length must stay the same?','Arc and base rim','Arc and vertical height','Radius and diameter','The arc must join the base without a gap.','C')],
ct:[num('conenet','Example 7. Total area is 96π cm². The radius is 6 cm. How many π cm² cover the curved skin?',60,'Remove the 36π cm² disc.','B'),
 num('slant','The curved skin is 60π cm². The radius is 6 cm. Find the slant height in cm.',10,'Divide the curved area by π and the radius.','C')],
sv:[num('ice','Example 9. A hemisphere of radius 6 cm sits on a cone of height 10 cm and the same radius. How many π cm³ fill the model?',264,'The half-ball holds 144π and the cone holds 120π cubic centimetres.')],
sa:[num('capsule','Example 12. Two round ends of radius 2 mm share a cylinder. Total volume is 140π/3 mm³. Find cylinder length in mm.',9,'Remove one sphere of volume, then divide by the circular base area.'),
 num('capsule','The cylinder is 9 mm long. Each end extends 2 mm. Find capsule length in mm.',13,'Include one radius at each end.'),
 num('capsule','Find the capsule’s outside area in mm² to 3 significant figures.',163,'Its two round ends and straight wall cover 52π mm².','B')],
hemi:[num('hemi','Example 11. Half a watermelon has total surface area 432π cm². Find its radius in cm.',12,'The three equal disc areas give 144π cm² per disc.','F')],
ar:[num('twoorbs','Two spheres have areas in the ratio 25 to 36. The larger radius is 6 units. Find the smaller radius.',5,'Take the square root of the area scale.','D')],
vr:[num('hemi','Two hemispheres have volumes in the ratio 1 to 8. The larger has area 128 mm². Find the smaller area.',32,'The length ratio is one to two. The area ratio is one to four.','D'),
 num('snow','A snowman has two balls with volumes in the ratio 8 to 27. The larger diameter is 3 units. Find the smaller diameter.',2,'Take the cube root of the volume scale.','D'),
 num('snow','The larger snowball has area 1.8π m². How many π m² cover the smaller one?',0.8,'Scale the area by four ninths.','D'),
 num('blocks','STEM Zone. An adult bear is twice the height of its similar cub. How many cub volumes match the adult?',8,'Twofold growth in three directions gives eightfold volume.','D')],
fv:[num('ex18','Example 18. The large pyramid has square side 12 m and height 9 m. Find its volume in m³.',432,'Use the one-third share of the matching prism.'),
 num('ex18','The top has square side 4 m and height 3 m. Find its volume in m³.',16,'The top is a similar pyramid.'),
 num('ex18','Remove the 16 m³ tip from the 432 m³ pyramid. Find the remaining volume in m³.',416,'Only the lower piece remains.','E'),
 C('cut','Compare the remainder with the whole. Which is larger?','The original solid','The remainder','They are equal','Removing a positive volume makes the remainder smaller.','E')],
fc:[num('pudding','Example 19. Pudding radii are 2 and 4 cm. The band is 4.5 cm high. Find the missing tip height in cm.',4.5,'The small cone has half the full height.'),
 num('pudding','The whole holds 48π cm³ and the tip holds 6π cm³. How many π cm³ fill the pudding?',42,'Remove the smaller cone.','E')],
ft:[C('frnet','El Castillo has stepped square terraces. Which face shape models a side of one frustum?','Trapezium','Full triangle','Disc','A parallel slice of a pyramid leaves trapezium sides.'),
 C('bucket','A sand bucket has an open top. Which face is left out of its material area?','Upper disc','Lower disc','Curved band','The open end contributes no material.','B')]
};
const checks=[
 ['checktri','B is the projection of A on plane VBC.',true,'AB is perpendicular to both VB and BC at B.'],
 ['checktri','VC is the height corresponding to base VAB.',false,'BC meets both AB and VB at right angles. BC is the corresponding height.'],
 ['checkpyr','All side faces of this regular pyramid are equilateral.',true,'In this figure each base edge and each slant edge measures 10 cm.'],
 ['checkpyr','This pyramid has volume 1000/3 cm³.',false,'The 10 cm slant edge is longer than the vertical height.'],
 ['checkcone','The closed cone has total surface area 135π cm².',false,'135π covers only the side. The 81π base gives 216π cm² in total.'],
 ['hemi','A hemisphere of radius 6 cm has volume 288π cm³.',false,'288π cm³ fills the whole sphere. Half of it is 144π cm³.'],
 ['sphere','For a sphere of diameter d metres, the surface area is πd² m².',true,'Four circular areas with radius d/2 give this result.'],
 ['trap','The upper trapezium PQUT has 4/9 of the area of PQRS.',false,'The trapeziums are not known to be similar. Two parallel widths alone do not give this area ratio.'],
 ['checkcut','The small cone Q and frustum R have volume ratio 1 to 8.',false,'The whole cone holds 27 small cones. Removing Q leaves 26. Q:R = 1:26.'],
 ['checkcut','The curved areas of the full cone P and small cone Q are in the ratio 9 to 1.',true,'Their length ratio is three to one. Area scales in two directions.']
];
const verification=[
 ['Net verification','sector','When the sheet closes, which edges meet?',['The arc and the base rim','Two straight radii of different cones','The tip and the rim'],'The arc wraps the base once. Add each included net piece once.'],
 ['Dimension verification','blocks3','Which unit belongs to a stack of unit cubes?',['cm³','cm','cm²'],'One direction measures length, two measure area, and three measure volume.'],
 ['Large-minus-small verification','cut','The whole holds 27 cups. The tip holds one. How many cups remain?',['26','9','28'],'The removed cup and the remainder fit back into the whole.']
];
for(let i of [8,9]){let [pic,claim,ok,why]=checks[i];practice.fv.push(pick(pic,'Checkpoint '+(i+1)+'. '+claim,[ok?'Correct':'Incorrect',ok?'Incorrect':'Correct'],why,'E'))}
sv.steps.push(num('thirdstacks','The cylinder spans two radii in height. Keep two thirds of each radius-high stack. How many third-stacks do you keep?',4,'Two thirds from each of two stacks gives four third-stacks.'));
const chains=[
 [
  ['arc','The opened cone has one curved edge. What matches it on the cone?',['Base circumference','Upright height','Base area'],'The arc wraps once around the base rim.'],
  ['sector','Which cone length gives the sector radius?',['Slant height','Base diameter','Upright height'],'A straight radius of the sheet runs along the slope.'],
  ['conenet','The sheet covers 30 cm². The separate disc covers 9 cm². Find their combined area.',['39 cm²','21 cm²','270 cm³'],'The two pieces cover separate surfaces. Their areas add.']
 ],[
  ['radius','Which unit measures a line from the centre to the rim?',['cm','cm²','cm³'],'One length uses centimetres.'],
  ['grid3','Each edge grows three times as long. How many unit squares cover the new face?',['9','3','27'],'Two directions grow. Area is measured in cm².'],
  ['blocks3','Stack three layers of nine cubes. Which volume do they occupy?',['27 cm³','9 cm²','3 cm'],'Three directions grow. Volume is measured in cm³.']
 ],[
  ['cut','Which piece is similar to the complete pointed solid?',['The tip','The remaining band','The cutting plane'],'The tip and whole have corresponding lengths in the same ratio.'],
  ['cutfixed','The whole is three times as tall as its similar tip. How many one-unit tips match its volume?',['27','9','3'],'Volume changes in three directions.'],
  ['cutfixed','The whole holds 27 cups. Remove one cup for the tip. How many remain?',['26','9','28'],'The removed tip and the remaining frustum fit back into the whole.']
 ]
];

// Section quizzes reuse the workbook's single-question practice flow.
// Append new questions so progress saved against earlier lesson IDs stays valid.
const sectionQuizzes = [
  [
    C('circle','The diagram shows a 6 cm diameter. What is the circumference?','6π cm','3π cm','9π cm','Multiply the diameter by π to get the distance around the circle.'),
    C('quarter','A circle has area 40 cm². What is the area of its quarter-circle sector?','10 cm²','20 cm²','160 cm²','A quarter turn covers one of four equal parts of the circle.'),
    C('cubeletters','A cube has a base area of 16 cm² and a height of 4 cm. What is its volume?','64 cm³','20 cm³','16 cm³','Stack four 1 cm layers, each with area 16 cm².'),
    C('cylinder','A cylinder has base area 12 cm² and volume 60 cm³. How high is it?','5 cm','48 cm','72 cm','Divide the volume by the area of one layer to find the height.')
  ],
  [
    C('height','A pyramid has a 15 cm sloping edge and a 12 cm perpendicular from the tip to the base. What is its height?','12 cm','15 cm','3 cm','Height is measured at a right angle to the base plane.','A'),
    C('two','A line is perpendicular to one line in a plane. What would also prove it perpendicular to the plane?','A right angle to a second line in the plane through the same point','A right angle to a parallel line in the plane','Equal lengths along the two lines','Test two distinct lines in the plane that cross at the foot.','A'),
    C('oblique','A pyramid’s tip is moved sideways at the same level above its base. What happens to the height?','It stays the same','It always increases','It always decreases','The foot moves sideways. The perpendicular distance to the plane stays the same.','A'),
    C('otherface','When a different face becomes the base, which height should you use?','The perpendicular distance from the opposite vertex to the new base plane','The height for the old base','The longest edge on the new base','Changing the base changes the plane you measure to.','A')
  ],
  [
    C('height','A pyramid has a base area of 24 cm² and a perpendicular height of 9 cm. What is its volume?','72 cm³','216 cm³','108 cm³','The matching prism holds 216 cm³. The pyramid takes one third.'),
    C('split','A pyramid holds 40 cm³. What volume does the prism with the same base and height hold?','120 cm³','40 cm³','80 cm³','The matching prism holds three times as much.'),
    C('pnet','Each of the four side triangles has area 18 cm². The base has area 36 cm². What is the total surface area?','108 cm²','72 cm²','54 cm²','The four triangles cover 72 cm². Add the 36 cm² base.','B'),
    C('regular','A pyramid’s base area stays fixed and its perpendicular height doubles. How does its volume change?','It doubles','It quadruples','It stays the same','The base stays the same. Twice the height gives twice the share of the matching prism.','A')
  ],
  [
    C('triangle','A right cone has radius 5 cm and vertical height 12 cm. What is its slant height?','13 cm','17 cm','7 cm','The two perpendicular lengths give 25 + 144 = 169. The slant height is the square root of 169.','A'),
    C('cone','A cone has radius 2 cm and perpendicular height 9 cm. What is its volume?','12π cm³','36π cm³','6π cm³','The base covers 4π cm². The matching cylinder holds 36π cm³, and the cone takes one third.'),
    C('conenet','A cone has radius 5 cm and slant height 13 cm. What is its curved surface area?','65π cm²','90π cm²','25π cm²','The sector arc is 10π cm long. Half the arc length times the sector radius gives 65π cm².','C'),
    C('conenet','A closed cone has curved area 42π cm² and base area 9π cm². What is its total surface area?','51π cm²','42π cm²','33π cm²','Add the curved surface and the circular base.','B')
  ],
  [
    C('spherein','A sphere has radius 3 cm. What is its volume?','36π cm³','54π cm³','18π cm³','The matching cylinder is 6 cm tall and holds 54π cm³. The sphere occupies two thirds of that.'),
    C('sphere','A sphere has diameter 10 cm. What is its surface area?','100π cm²','400π cm²','25π cm²','The radius is 5 cm. Four discs of that radius cover the same area.','B'),
    C('hemi','A solid hemisphere has radius 4 cm. What is its total surface area?','48π cm²','32π cm²','64π cm²','The curved part covers 32π cm². Add the 16π cm² flat disc.','F'),
    C('hemi','A sphere holds 288π cm³. How much does one hemisphere hold?','144π cm³','96π cm³','288π cm³','The cut through the centre divides the volume equally.')
  ],
  [
    C('grid','One rectangle is similar to another with twice its length. The larger area is 48 cm². What is the smaller area?','12 cm²','24 cm²','96 cm²','Both dimensions double, so the area grows fourfold. Divide 48 by four.','D'),
    C('blocks3','A model is enlarged by a length scale of 3. Its old volume is 2 cm³. What is its new volume?','54 cm³','18 cm³','6 cm³','Volume grows by 3 × 3 × 3. Multiply 2 by 27.','D'),
    C('twoorbs','Two similar solids have an area ratio of 4:9. What is their corresponding length ratio?','2:3','4:9','8:27','Take the square root of each part of the area ratio.','D'),
    C('twoorbs','Two similar solids have a volume ratio of 8:27. What is their surface area ratio?','4:9','2:3','8:27','The cube roots give a length ratio of 2:3. Square both lengths to get 4:9.','D')
  ],
  [
    C('cut','A full cone holds 150 cm³. Its cut-off tip holds 24 cm³. What is the frustum volume?','126 cm³','174 cm³','24 cm³','Remove the small cone’s volume from the full cone’s volume.','E'),
    C('cut','A similar tip is half as tall as the full cone. The full cone holds 80 cm³. What is the frustum volume?','70 cm³','40 cm³','10 cm³','The half-size tip holds one eighth of 80 cm³, or 10 cm³. The remaining volume is 70 cm³.','E'),
    C('cutskin','The full cone’s curved area is 60π cm². The tip’s curved area is 15π cm². What is the remaining curved area?','45π cm²','75π cm²','15π cm²','The curved band is the full curved surface with the tip’s curved surface removed.','E'),
    C('frnet','A closed frustum has base areas of 16 cm² and 36 cm². Its side faces cover 60 cm². What is its total surface area?','112 cm²','96 cm²','60 cm²','Add the areas of both flat ends and all side faces.','B'),
    num('frustumTriangles','A conical frustum has base radius 8 cm, top radius 2 cm and height 9 cm. Extend the sides to meet the original tip. How high is the whole cone in cm?',12,'The cut is parallel to the base, so the half-sections form similar right triangles. Let x be the tip height. Then x/(x + 9) = 2/8, so x = 3 cm. The whole cone is 12 cm high.','E'),
    num('frustumTriangles','The whole cone has radius 8 cm and height 12 cm. The tip has radius 2 cm and height 3 cm. How many π cm³ does the frustum hold?',252,'Whole cone: ⅓ × π × 8² × 12 = 256π cm³. Tip: ⅓ × π × 2² × 3 = 4π cm³. Subtract to get 252π cm³.','E')
  ]
];
