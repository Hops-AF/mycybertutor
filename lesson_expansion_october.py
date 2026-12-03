"""Practical account and sharing lessons. Existing IDs and progress stay intact."""
def extend(lesson, paths, sources, slugs, practice, visuals):
 sources.update({
  'recovery_codes': {'title':'Google Account Help: Backup codes','url':'https://support.google.com/accounts/answer/1187538?hl=en'},
  'mfa_recovery': {'title':'OWASP: MFA recovery and reset','url':'https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html'},
  'account_devices': {'title':'Google Account Help: Devices with account access','url':'https://support.google.com/accounts/answer/3067630?hl=en'},
  'session_security': {'title':'OWASP: Session management','url':'https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html'},
  'drive_sharing': {'title':'Google Drive Help: Share files and choose access','url':'https://support.google.com/drive/answer/2494822?hl=en'},
 })
 entries=[
  ('essentials-8','essentials','Keep a way back into your account','protecting-recovery-codes',
   'Losing a phone should not mean losing every way into your account. Plan a protected recovery route while you still have access.',
   [('Prepare before you need it','If a service offers recovery or backup codes, create them through its real account settings. They often replace an unavailable second factor, not the account password. Follow that service’s instructions.'),
    ('Protect the fallback','Store codes somewhere you can reach if your usual device is gone, such as a protected printed copy. Avoid keeping the only copy behind the account you are trying to recover. Treat recovery material as a secret.'),
    ('Use it, then review it','Google’s backup codes are single use; creating a new set invalidates its old set. Other services may work differently. After recovery, review your sign-in methods and replace exposed recovery material. Never send a code to someone offering to help.')],
   'Leo loses his phone during a trip. His only screenshot of his recovery codes is on that phone. A safer plan would have left a protected recovery method available elsewhere. Sam can help him find the provider’s official recovery page without ever receiving his codes.',
   'Prepare a protected recovery method before you lose access. Keep recovery codes private.',
   'Which recovery plan avoids depending entirely on the phone you might lose?',
   ['Keep the only code screenshot on that phone','Send all codes to a group chat','Keep a protected copy you can reach without that phone','Turn off every sign-in check'],2,
   'The backup needs to remain reachable when the normal route fails, while still being protected from other people.', ['recovery_codes','mfa_recovery'],
   ('Someone claiming to be support asks you to read out a recovery code. What should you do?', ['Send one because it works only once','Keep it private and open the provider’s official recovery process yourself','Post it so others can check it','Send your password too'],1,'A one-use secret can still give someone access. Navigate independently to the service’s recovery process.')),
  ('essentials-9','essentials','Sign a lost device out of your account','sign-out-lost-devices',
   'A device can stay signed in after the original login. Learn to review those sessions and remove access from a device you no longer control.',
   [('Find the account’s session controls','From a trusted device, open the service’s known address and its security or device settings. Look for active sessions or signed-in devices. Names and controls vary by provider.'),
    ('Remove the access you no longer trust','Sign out the lost device’s sessions and check the resulting status. A device may have several sessions. If a password might be exposed, change it too; do not assume every service ends every session after a password change.'),
    ('Understand what sign-out does','Revoking a session stops that session’s future authorized requests. It does not erase downloaded files or replace a device lock or approved remote-wipe process. Report a lost work device to your organization’s support team.')],
   'Leo’s account lists a current phone and a lost laptop. He signs out the laptop’s sessions, verifies the result, and keeps his current phone connected. A nearby city in the activity list alone would not prove an intruder was there; location and activity times need context.',
   'Review active sessions, remove access you no longer control, and verify the result. Sign-out is not a device wipe.',
   'You have changed a password after losing a laptop. What should you check next?',
   ['Whether the wallpaper changed','Whether that service ended the laptop’s sessions; revoke any that remain','Whether deleting a bookmark logs out every device','Whether the laptop name sounds familiar'],1,
   'Password changes and session revocation are related but provider-specific. Check the session list and remove remaining access.', ['account_devices','session_security'],
   ('The lost laptop now shows “Signed out.” What does that establish?', ['Every downloaded file was erased','All accounts on the laptop are safe','The selected account session was ended; local files need separate handling','The device can no longer start'],2,'Session revocation affects account access. It does not wipe the laptop or sign out unrelated services.')),
  ('cloud-7','cloud','Share with the right people and permissions','safer-file-sharing',
   'Sharing asks two separate questions: who can open this file, and what can they do with it? Set both deliberately before sending the link.',
   [('Choose the audience','Use named recipients or an appropriate restricted group when a file is meant for specific people. “Anyone with the link” broadens the audience to other link holders, including people who receive a forwarded link.'),
    ('Choose the smallest useful role','Someone who only needs to read usually does not need editing access. Compare viewer, commenter, and editor roles with the task. Viewing access is not a promise that a recipient cannot copy the information.'),
    ('Review effective access','Check existing people, groups, and parent-folder permissions as well as the link setting. In Google Drive, a folder’s inherited access can still apply to a file. Remove access when the task ends, following your team’s rules.')],
   'Leo wants Sam to read a draft. He keeps the link restricted, invites the correct Sam, and selects Viewer. Sending the same link in a busy group chat would not itself grant that group access. He still checks whether a parent folder already shares the file more widely.',
   'Match the audience and the role to the task. Check inherited access before sending the link.',
   'Sam only needs to read a private draft. Which sharing choice best fits?',
   ['Anyone with the link can edit','Invite the intended Sam with viewer access and review existing access','Make it public for easier delivery','Give every contact editor access'],1,
   'A named recipient and a read-only role match this task. Review other access routes before assuming the file is private.', ['drive_sharing','access'],
   ('A file’s link is restricted, but its parent folder is shared with the whole team. What should you check?', ['Only the file’s color','Whether inherited folder access still lets the team open it','Whether the link is short','Nothing; restricted always removes every other permission'],1,'The link setting is only one access route. Review inherited and existing permissions as well.')),
 ]
 diagrams={
  'essentials-8': [('Prepare','Set up the service’s recovery option while signed in.'),('Protect','Keep a reachable backup separate from the failure you are planning for.'),('Recover','Use the official process, then review your sign-in methods.')],
  'essentials-9': [('Before','Lost laptop: active. Current phone: active.'),('Action','Sign out the lost laptop’s account sessions.'),('After','Verify the sign-out. Handle local files and device security separately.')],
  'cloud-7': [('Audience','Who may open it? Invite the intended recipient.'),('Role','What may they do? Read-only fits a reading task.'),('Other routes','Who already has access through a group or folder?')],
 }
 for id,path,title,slug,intro,points,example,takeaway,q,opts,a,why,refs,p in entries:
  lesson(id,path,title,intro,points,example,takeaway,q,opts,a,why,refs)
  slugs[id]=slug
  practice[id]=dict(question=p[0],options=p[1],answer=p[2],explanation=p[3])
  visuals[id]=dict(kind='flow',title={'essentials-8':'Plan for the missing device','essentials-9':'End the session, then check','cloud-7':'Three checks before you share'}[id],context='Follow the decision from the situation to the result.',items=diagrams[id],caption=takeaway,question=q,answer=why,headers=None)
 for path in paths:
  path['topics'] += {'essentials':['Account recovery','Device sessions'],'cloud':['File sharing']}.get(path['id'],[])
