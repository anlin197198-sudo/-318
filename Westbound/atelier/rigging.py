"""Armatures, material library and source file assembly for the field editions."""
from kernel import *
from collections import defaultdict
from mathutils import Matrix,Quaternion
import random
def bind_armature(name,table,coll):
    arm=bpy.data.armatures.new(name+' · 骨骼')
    ob=bpy.data.objects.new(arm.name,arm);coll.objects.link(ob)
    bpy.context.view_layer.objects.active=ob;ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    children=defaultdict(list)
    for j,(parent,q) in table.items():children[parent].append(j)
    for j,(parent,q) in table.items():
        b=arm.edit_bones.new(j);b.head=to_blender(q)
        if parent:b.parent=arm.edit_bones[parent]
        if j in children and j!='head':
            tip=children[j][0];b.tail=to_blender(table[tip][1])
        else:
            if j=='head':t=(0,199,0) if 'hips' in table else (0,25,-121)
            elif j.startswith('ear'):t=(48 if j=='ear1' else -48,29,0)
            elif j=='pack':t=(0,21,127)
            elif j.startswith('hoof') or j.endswith('boot'):t=(0,-23,-108)
            elif j in ('brush','tail'):t=(0,-31,85)
            elif j.startswith('wing'):t=(0,-40,113)
            else:t=(0,-55,0)
            b.tail=b.head+V(to_blender(t))
        if (b.tail-b.head).length<.003:b.tail=b.head+V((0,0,.032))
        b.use_connect=False
    bpy.ops.object.mode_set(mode='OBJECT');ob.select_set(False)
    arm.display_type='STICK';ob.show_in_front=False
    # Do not hide the skeleton in the outliner; allow direct pose editing.
    return ob

def bind(obj,info,rig,bones):
    batches=defaultdict(list)
    groups=[obj.vertex_groups.new(name=j) for j in bones]
    for ix,r in enumerate(info):
        a,b,q=r[-3:]
        if a==b or q==0:batches[a,255].append(ix)
        elif q==255:batches[b,255].append(ix)
        else:batches[a,255-q].append(ix);batches[b,q].append(ix)
    for (i,amount),indices in batches.items():groups[i].add(indices,amount/255,'REPLACE')
    obj.parent=rig
    mod=obj.modifiers.new('骨骼蒙皮','ARMATURE');mod.object=rig
    mod.use_deform_preserve_volume=False

def parent_bone(child,rig,name,origin):
    child.parent=rig;child.parent_type='BONE';child.parent_bone=name
    child.matrix_parent_inverse=Matrix.Identity(4)
    bpy.context.view_layer.update()
    child.matrix_world=rig.matrix_world @ Matrix.Translation(to_blender(origin))
    bpy.context.view_layer.update()

def material(slot,animals):
    key=('原野 / ' if animals else '行装 / ')+(['素色','脸与侧面','胸腹'][slot] if animals else ['配件','风壳','装备','眼镜','织带','冬装'][slot])
    if key in bpy.data.materials:return bpy.data.materials[key]
    P=Paint(key)
    attr=P.attr('Drapery',-1035,-337)
    a,b,c=P.separate(attr[0],-784,-311)
    lookup={1:('wild','muzzle'),2:('wild','breast')} if animals else {1:('shell','shell'),2:('kit','kit'),5:('outer','outer')}
    if slot in lookup:
        x,y=lookup[slot]
        t=P.texture(P.load(x+'.png'),'面料 A',-1332,458)
        u=P.texture(P.load(y+'.png'),'面料 B',-1332,115)
        tex=P.colour('MIX',t,u,a,-899,347)
        bump=P.node('Bump',-342,-205)
        P.link(.147,bump.inputs['Strength']);P.link(.00072 if animals else .000491,bump.inputs['Distance'])
        P.link(tex,bump.inputs['Height']);P.link(bump.outputs[0],P.bs.inputs['Normal'])
    else:
        tex=P.attr('Swatch',-786,313)[0]
        if slot==3:P.bs.inputs['Metallic'].default_value=.4
    P.base(P.colour('MULTIPLY',tex,b,1.,-521,268))
    P.link(c,P.bs.inputs['Roughness'])
    P.bs.inputs['Specular IOR Level'].default_value=.291
    P.mat.diffuse_color=clr([0x2a2928,0xb4562c,0x52483f,0x152026,0x614031,0x495769][slot])+(1.,)
    return P.mat

def surface(sh,rig,bones,collection,wild=False,deltas=True):
    geo=sh.mesh();ob=bpy.data.objects.new(sh.name,geo)
    collection.objects.link(ob)
    for k in [0,1]:sh.uv(geo,['面料 A','面料 B'][k],[v[2*k:2*k+2] for v in sh.info])
    geo.uv_layers.active_index=0
    sh.attr(geo,'Drapery',[(v[4]/255,v[6]/255,v[7]/255,1.) for v in sh.info])
    sh.attr(geo,'Swatch',[(*map(linear,v[8:11]),1.) for v in sh.info])
    kinds=sorted(set(v[5] for v in sh.info))
    for num in kinds:geo.materials.append(material(num,wild))
    geo.polygons.foreach_set('material_index',[kinds.index(sh.info[f[0]][5]) for f in sh.polygons])
    if deltas:sh.shape(ob)
    bind(ob,sh.info,rig,bones)
    sh.group(ob)
    geo.update()
    return ob
def clothing(index,pat,rig,collection,extras=None):
    from pattern import BONE,BONES,shape
    hidden={'Cap','Goggles','Wool','Scarf','Pin','Apron'}
    if index in (2,3,5):hidden.update(('Rucksack','Webbing'))
    if extras is not None:hidden=extras
    dress=Shell('%02d  '%(index+1)+['日照 · 冲锋衣','夜色 · 羽绒服','牧歌 · 羊羔绒夹克'][pat.coat])
    remap={}
    for (i,name),(j,_) in zip(pat.sections,pat.sections[1:]+[(len(pat.xyz),'')]):
        if name in hidden:continue
        dress.section(name)
        for k in range(i,j):
            p=pat.xyz[k];r=pat.info[k]
            u=remap[k]=dress.add(p,r)
            if r[-3]!=BONES.index('head'):
                for t in ('Frame','Build'):dress.delta(t,u,shape(p,r[-3:],t))
    dress.polygons=[tuple(remap[i] for i in f) for f in pat.polygons if f[0] in remap]
    ob=surface(dress,rig,BONE,collection)
    if ob.data.shape_keys is None:return ob
    keys=ob.data.shape_keys.key_blocks
    keys['Frame'].value=[0,.991,0,.795,0,.808][index]
    keys['Build'].value=[0,0,.486,.182,.789,.27][index]
    return ob
def relax(rig,index):
    # Keep the reference pose, with a small amount of counterpoise in Pose mode.
    table=rig.data.bones
    def rotate(j,axis,angle):
        R=table[j].matrix_local.to_3x3().inverted() @ V(axis)
        pb=rig.pose.bones[j];pb.rotation_mode='QUATERNION';pb.rotation_quaternion=Quaternion(R,angle)
    for d,sym in [(-1,'l'),(1,'r')]:
        rotate(sym+'arm',(-.99,.07,d*.741),.151)
        rotate(sym+'fore',(1,0,-d*.22),.37+sin(index*5+d)*.073)
        rotate(sym+'fingers',(0.,.72,d),.381)
        rotate(sym+'thigh',(0,0,1),.016*d)
    rotate('head',(0,0,1),(.117,-.133,-.201,.232,-.123,.141)[index])
    bpy.context.view_layer.update()
def viewport(location,scale):
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                sp=area.spaces.active;sp.clip_start=.003
                sp.shading.type='SOLID';sp.shading.color_type='SINGLE'
                sp.shading.single_color=(.643,.6,.555);sp.shading.show_cavity=True
                sp.overlay.show_overlays=False
                sp.region_3d.view_distance=scale
                sp.region_3d.view_location=location
                sp.region_3d.view_rotation=(.067,.026,.683,.727)
                sp.region_3d.view_rotation=(V((-.2,-1.,-.062)).to_track_quat('-Z','Y'))
                sp.region_3d.view_perspective='ORTHO'
def save(name):
    bpy.context.preferences.filepaths.save_version=0
    bpy.context.preferences.filepaths.file_preview_type='NONE'
    bpy.ops.wm.save_as_mainfile(filepath=str(here/name),compress=True)
def characters(argv):
    from pattern import BONE,Pattern
    from portrait import LABEL
    bpy.ops.wm.open_mainfile(filepath=str(here/'Heads.blend'),load_ui=False)
    from studio import setup,look,render
    scene=bpy.context.scene
    people=sorted((ob for ob in scene.objects if ob.type=='MESH'),key=lambda ob:ob.name)
    assert len(people)==6
    patterns=[Pattern(1,k) for k in range(3)]
    rigs=[]
    for k,h in enumerate(people):
        c=h.users_collection[0]
        rig=bind_armature('%02d  '%(k+1)+LABEL[k],BONE,c)
        parent_bone(h,rig,'head',BONE['head'][1])
        coat=clothing(k,patterns[[0,1,2,0,2,1][k]],rig,c)
        rig['说明']='头部含眨眼、微笑和说话形态键，衣装有体型键。进入姿态模式调节骨骼。'
        relax(rig,k)
        rig.location=(.982*(2.5-k),0.,0.)
        rigs.append(rig)
    # Store the optional pieces independently in a disabled collection.
    swaps=bpy.data.collections.new('07  换装件 · 备用')
    scene.collection.children.link(swaps)
    parts={'Cap','Goggles','Wool','Scarf','Pin','Apron'}
    for i,show in enumerate([{'Cap','Goggles'},{'Wool','Scarf'},{'Pin','Apron'}]):
        hidden={n for _,n in patterns[0].sections if n not in show}
        ob=clothing(0,patterns[0],rigs[0],swaps,hidden)
        ob.name=['遮阳帽与墨镜','针织帽与围巾','工牌与围裙'][i]
    swaps.hide_viewport=True;swaps.hide_render=True
    scene.unit_settings.system='METRIC'
    setup((2.731,2.541,1.644),(rigs[0].location.x,0.,1.521),1.181,(1920,1080),samples=18)
    viewport((0,0,1.016),3.96)
    bpy.context.view_layer.update()
    save('Cast.blend')
    if 'maps' in argv:
        for k in [0,1,2]:
            if k:continue
            render('field'+str(k))


def coat_fur(model,rig,c):
    if not model.guide:return
    fur=Shell('梳理层 · '+model.name)
    seed=random.Random(271333+model.k);rnd=seed.uniform
    # Thin tapered polyshell fibres share the parent's weights. They can be
    # edited in the viewport and deform with every ear, tail and limb bone.
    for index,d,n,r,phase in model.guide:
        if r<.05:continue
        p=V(model.xyz[index])
        across=d.cross(n).normalized()
        for i in range(5):
            offset=rnd(-1,1);sty=rnd(.76,1.18)
            start=len(fur.xyz)
            attr=model.info[index];a=list(attr)
            a[6]=int(clip(attr[6]*rnd(.612,1.11),0,255));attr=tuple(a)
            for t in (0.,.205,.487,.784,1.):
                mid=p+d*(t*sty)+n*((.427*sin(t*3.2)-.213)*r)
                mid+=across*(r*(offset*(1-.37*t)+sin(t*7.44+phase)*.273))
                w=min(1.36,r*.119)*(.99-.95*t)
                fur.add(mid-across*w,attr);fur.add(mid+across*w,attr)
            for k in range(4):fur.row(start+2*k,start+2*k+2,2,False)
    return surface(fur,rig,model.joints,c,True,False)
def habitat(models,argv):
    from studio import setup,look,render
    sc=bpy.context.scene
    sc.unit_settings.system='METRIC'
    actors=[]
    for k,m in enumerate(models):
        c=bpy.data.collections.new(str(k+1)+'  '+m.name);sc.collection.children.link(c)
        rig=bind_armature(m.name,m.joints,c)
        base=surface(m,rig,m.joints,c,True)
        ob=coat_fur(m,rig,c)
        rig['说明']='骨骼控制四肢、耳朵和尾部。Blink 形态键控制闭眼。毛发层独立选取。'
        rig.location=(2.69-1.866*k,0,.0 if k<3 else .065)
        rig.rotation_euler.z=-.831
        actors.append(rig)
    center=(2.69,0,.904)
    sceneCam=setup((2.916,4.863,1.741),center,3.746,(1920,1080),samples=12)
    for ob in sc.objects:
        if ob.type=='LIGHT':
            ob.location=V(center)+(ob.location-V(center))*3.1
            ob.data.energy*=10.7;ob.data.size*=3.1
    viewport((0.,0.,.863),5.312)
    bpy.context.view_layer.update()
    save('Nature.blend')
    if 'maps' in argv:
        for rig in actors[1:]:rig.users_collection[0].hide_render=True
        render('bison')
