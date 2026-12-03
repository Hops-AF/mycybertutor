"""Local, optional teaching clips. No embeds or third-party player requests."""
from html import escape
CLIPS={
 'essentials-8': dict(key='recovery',title='A way back in',description='Watch Leo use a protected recovery code when his phone is unavailable.',transcript=[('Leo','My phone’s gone. How do I get back in?'),('Sam','Use a recovery code you stored somewhere safe.'),('Leo','One code, one use. Keep the rest private.')],visual='The sign-in screen offers a recovery code. Leo retrieves his protected backup, uses one masked code, and marks that code used. The remaining codes stay private.'),
 'essentials-9': dict(key='sessions',title='End the lost laptop’s session',description='Watch Leo remove a lost device’s access while keeping his current phone signed in.',transcript=[('Leo','Is my lost laptop still signed in?'),('Sam','Check your active sessions. Sign that device out.'),('Leo','Signed out. My current phone stays connected.')],visual='An account lists a lost laptop and a current phone. Leo selects Sign out for the laptop. Its status changes to Signed out; the phone remains active. A note explains that signing out does not erase local files.'),
 'cloud-7': dict(key='sharing',title='Right person. Right permission.',description='Watch Leo narrow a draft’s audience and give Sam only the access she needs.',transcript=[('Leo','Sam only needs to read this.'),('Sam','Give me viewer access. Keep the link restricted.'),('Leo','Right person. Right permission.')],visual='A draft starts with Sam invited as Editor and Anyone with the link enabled. Leo changes Sam to Viewer, then changes link access to Restricted. Sam can read the draft; an uninvited viewer has no access through this link. A note explains that inherited access still needs a separate check.'),
}
def render(id):
 clip=CLIPS.get(id)
 if not clip:return ''
 key=clip['key']; base=f'/assets/lesson-clips/{key}-v2'
 lines=''.join(f'<p><strong>{who}:</strong> {escape(line)}</p>' for who,line in clip['transcript'])
 return f'''<section class="lesson-clip" aria-labelledby="clip-title-{id}">
 <div class="lesson-clip-heading"><span class="eyebrow">See it in action · 15 seconds</span><h3 id="clip-title-{id}">{escape(clip['title'])}</h3><p>{escape(clip['description'])}</p></div>
 <div class="lesson-clip-player"><video controls playsinline preload="none" width="1080" height="1920" poster="{base}.webp" aria-label="{escape(clip['title'],quote=True)}" aria-describedby="clip-note-{id}">
 <source src="{base}.mp4" type="video/mp4"><track kind="captions" src="{base}.vtt" srclang="en" label="English">
 Your browser cannot play this video. <a href="{base}.mp4">Open the MP4</a> or read the transcript below.</video></div>
 <p class="lesson-clip-note" id="clip-note-{id}">Optional. Captions are shown in the video. Use full screen for a closer look. Illustrative screens; your service may look different.</p>
 <details class="lesson-clip-transcript"><summary>Read the transcript and visual description</summary>{lines}<p><strong>On screen:</strong> {escape(clip['visual'])}</p><p class="lesson-clip-note">Animated characters with synthetic voices.</p></details></section>'''
