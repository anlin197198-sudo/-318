"""Neutral portrait studio for checking the geometry. All shots use Cycles."""
from kernel import *
from mathutils import Vector
sc=bpy.context.scene
def look(node,src,target):
    node.location=src;node.rotation_euler=(Vector(target)-Vector(src)).to_track_quat('-Z','Y').to_euler()
def material(name,colour,rough):
    p=Paint(name,rough);p.base(colour);return p.mat
def setup(position,target,scale,size,samples=8,bg=(.065,.058,.055,1)):
    sc.render.engine='CYCLES'
    sc.render.threads_mode='AUTO'
    sc.cycles.samples=samples;sc.cycles.use_denoising=True;sc.cycles.max_bounces=3
    sc.cycles.diffuse_bounces=2;sc.cycles.glossy_bounces=2;sc.cycles.seed=318
    sc.render.resolution_x=size[0];sc.render.resolution_y=size[1];sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='PNG'
    sc.render.image_settings.color_mode='RGB'
    sc.world=bpy.data.worlds.new('Neutral backdrop')
    sc.world.use_nodes=True
    bk=sc.world.node_tree.nodes.get('Background')
    bk.inputs['Color'].default_value=bg;bk.inputs['Strength'].default_value=1.
    sc.view_settings.view_transform='AgX'
    sc.view_settings.look='AgX - Medium High Contrast'
    c=bpy.data.cameras.new('人物镜头')
    camera=bpy.data.objects.new(c.name,c);sc.collection.objects.link(camera)
    c.type='ORTHO';c.ortho_scale=scale;c.clip_start=.002
    sc.camera=camera;look(camera,position,target)
    def area(title,v,power,size,colour):
        src=Vector(target)+Vector(v)
        a=bpy.data.lights.new(title,'AREA');a.energy=power;a.shape='DISK'
        a.color=colour;a.size=size
        o=bpy.data.objects.new(title,a)
        sc.collection.objects.link(o);look(o,src,target)
    area('暖光',(.511,.727,.664),19.,.79,(1.,.88,.78))
    area('反光板',(-.608,.63,.247),7.,.83,(.792,.886,1.))
    area('蓝色轮廓光',(-.28,-.601,.622),21.,.62,(.83,.902,1.))
    return camera
def render(name):
    sc.render.filepath=str(here/'test'/(name+'.png'))
    bpy.ops.render.render(write_still=True)
