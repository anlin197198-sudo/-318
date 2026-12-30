"""Blender 5 batch entry point. No reference mesh is loaded at any stage."""
import sys,bpy,os,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from kernel import *
from portrait import Portrait,portrait_material,LABEL
from groom import Hair
argv=sys.argv[1+sys.argv.index('--'):] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.context.preferences.filepaths.file_preview_type='NONE'
scene=bpy.context.scene
def group(name,parent=None):
    coll=bpy.data.collections.new(name)
    (parent or scene.collection).children.link(coll);return coll

def faces():
    paint=portrait_material()
    heads=[];meshes=[]
    for k in (range(6) if 'one' not in argv else [0]):
        start=time.perf_counter()
        pt=Portrait(k,1)
        ob=pt.object(group('%02d  '%(k+1)+LABEL[k]),paint)
        print('Sculpt',ob.name,len(pt.xyz),len(pt.polygons),'%.3f s'%(time.perf_counter()-start),flush=True)
        hair=Hair(pt)
        hair.object(ob)
        heads.append(ob)
        if 'sample' not in argv:
            meshes.append([pt.emit(),Portrait(k,0).emit(),hair.emit()])
    if meshes:(root/'src'/'cast.json').write_text(json.dumps(meshes,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    return heads
def view(focus,dist):
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                sp=area.spaces.active;sp.clip_start=.003
                sp.shading.type='SOLID';sp.shading.color_type='SINGLE';sp.shading.single_color=(.66,.62,.588)
                sp.shading.show_cavity=True;sp.shading.cavity_type='BOTH'
                sp.region_3d.view_distance=dist
                sp.region_3d.view_location=focus
                sp.region_3d.view_rotation=(0,0,.70710678,.70710678)
def save(name):
    bpy.ops.wm.save_as_mainfile(filepath=str(here/name),compress=True)

def headStudio(heads):
    from studio import setup,material,render
    clay=material('石膏',(.36,.305,.251,1),.68)
    original=heads[0].data.materials[0]
    for h in heads:
        h.hide_render=True
        for kid in h.children:kid.hide_render=True
    chosen=int(next((a for a in argv if a.isdigit()),'0'))
    h=heads[chosen];h.hide_render=False
    for kid in h.children:kid.hide_render=False
    subjects=[h]
    for a in range(2):
        q=h.copy();h.users_collection[0].objects.link(q);subjects.append(q)
        for kid in h.children:
            g=kid.copy();q.users_collection[0].objects.link(g);g.parent=q
    for i,p in enumerate(subjects):
        p.location.x=.304*(1-i)
        p.rotation_euler.z=[.03,.672,1.54][i]
    setup((0,1.47,.143),(0,0,.118),.917,(1944,796),samples=8)
    if 'clay' in argv:
        for sub in subjects:
            for child in sub.children:child.hide_render=True
        h.data.materials[0]=clay
        render('clay'+str(chosen))
    if 'maps' in argv:
        for sub in subjects:
            for child in sub.children:child.hide_render=False
        h.data.materials[0]=original
        render('tone'+str(chosen))
if 'nature' in argv:
    import nature
    nature.run(argv)
elif 'costume' in argv:
    from pattern import Pattern,boneData
    wardrobe=[Pattern(i,coat) for coat in range(3) for i in (1,0)]
    (root/'src'/'fabric.json').write_text(json.dumps({'bones':boneData(),'layout':[m.export() for m in wardrobe]},separators=(',',':')))
elif 'actor' in argv:
    import rigging
    rigging.characters(argv)
else:
    heads=faces()
    if 'sample' not in argv:
        for i,h in enumerate(heads):h.location=(.315*(1-i%3),0,1.568-.36*(i//3))
        view((0,0,1.461),1.128)
        save('Heads.blend')
        for i,h in enumerate(heads):h.location=(0,0,0)
    if 'clay' in argv or 'maps' in argv:headStudio(heads)
