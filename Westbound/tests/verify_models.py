"""Open shipping Blender projects without using any UI state or external paths."""
import bpy,sys
from pathlib import Path
root=Path(__file__).resolve().parents[2]/"outputs"
argv=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
files=[(p,int(n)) for p,n in zip(argv[::2],argv[1::2])] if argv else [("向西318-旅行者.blend",6),("向西318-高原动物.blend",4)]
for filename,count in files:
    path=Path(filename) if argv else root / filename
    bpy.ops.wm.open_mainfile(filepath=str(path.resolve()),load_ui=False,use_scripts=False)
    scene=bpy.context.scene
    rigs=[o for o in bpy.data.objects if o.type=="ARMATURE"]
    meshes=[o for o in bpy.data.objects if o.type=="MESH"]
    maps=[i for i in bpy.data.images if i.source=="FILE" and i.users]
    external=[i.name for i in maps if not i.packed_file]
    print("CHECK",filename,"armatures",len(rigs),"bones",sum(len(r.data.bones) for r in rigs),"meshes",len(meshes),"verts",sum(len(o.data.vertices) for o in meshes),"textures",len(maps),"external",external,"libs",len(bpy.data.libraries),flush=True)
    print("OBJECTS", [(r.name,len(r.data.bones)) for r in rigs],flush=True)
    assert len(rigs)>=count and len(meshes)>=count and not bpy.data.libraries and not external
    for i in maps:
        assert i.size[0]>0 and i.size[1]>0
    for frame in (1,20):
        scene.frame_set(frame)
        depsgraph=bpy.context.evaluated_depsgraph_get()
        for o in meshes:
            shape=o.evaluated_get(depsgraph)
            assert all(abs(n)<1e4 for c in shape.bound_box for n in c),o.name
    print("PASS",path.name,flush=True)
