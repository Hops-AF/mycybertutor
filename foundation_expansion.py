"""Two beginner paths with original examples and browser-only practice."""

LAB_IDS = {f'{path}-{n}' for path in ('systems', 'web') for n in range(1, 7)}

def render_lab(id):
    if id not in LAB_IDS:
        return ''
    return f'''<section class="foundation-lab" data-foundation-lab="{id}" aria-labelledby="foundation-lab-title">
      <p class="eyebrow">YOUR PRACTICE SPACE</p><h3 id="foundation-lab-title">Try the idea for yourself.</h3>
      <p>Enable JavaScript to explore this fictional exercise. The explanation and visual above remain available.</p>
    </section>'''

def extend(lesson, paths, sources, slugs, practice, visuals, scenes):
    systems = dict(id='systems', name='Computer & command-line foundations', level='Beginner', icon='terminal', color='blue', label='GET COMFORTABLE AT THE KEYBOARD', description='Explore files, permissions, processes, and logs in a friendly browser terminal.', outcome='Navigate a file system, inspect basic permissions, and find a useful clue in a log. A starting point for SOC and IAM practice.', topics=['Operating systems','Linux','Terminal','Files and paths','Permissions','Processes','Log investigation'])
    web = dict(id='web', name='Web & application security foundations', level='Beginner', icon='browser', color='peach', label='LOOK BEHIND THE PAGE', description='Follow a web request and discover how sessions, APIs, and access checks work.', outcome='Read a web request, explain a session, and spot where an application must check access and input. Build toward SOC, IAM, and cloud learning.', topics=['HTTP','Web requests','URLs','Status codes','Cookies','Sessions','APIs','Authorization','Input validation'])
    paths.insert(1, systems)
    paths.insert(3, web)
    new_sources = {
        'terminal': {'title':'Ubuntu: The Linux command line for beginners','url':'https://ubuntu.com/desktop/docs/en/latest/tutorial/the-linux-command-line-for-beginners/'},
        'terminal_intro': {'title':'Ubuntu: Welcome to the terminal','url':'https://ubuntu.com/server/docs/tutorial/welcome-to-the-terminal/'},
        'file_modes': {'title':'GNU Coreutils: File permission structure','url':'https://www.gnu.org/s/coreutils/manual/html_node/Mode-Structure.html'},
        'coreutils': {'title':'GNU Coreutils: File and text commands','url':'https://www.gnu.org/s/coreutils/manual/coreutils.html'},
        'processes': {'title':'Microsoft: Processes and threads','url':'https://learn.microsoft.com/en-us/windows/win32/procthread/about-processes-and-threads'},
        'grep': {'title':'Ubuntu: grep command manual','url':'https://manpages.ubuntu.com/manpages/noble/man1/grep.1.html'},
        'ubuntu_log_files': {'title':'Ubuntu: Viewing and monitoring log files','url':'https://ubuntu.com/tutorials/viewing-and-monitoring-log-files'},
        'debian_auth_log': {'title':'Debian Sources: Rsyslog configuration','url':'https://sources.debian.org/src/rsyslog/8.1901.0-1%2Bdeb10u2/debian/rsyslog.conf/'},
        'rhel_log_files': {'title':'Red Hat: Log files storing syslog messages','url':'https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/8/epub/configuring_basic_system_settings/assembly_troubleshooting-problems-using-log-files_configuring-basic-system-settings'},
        'http': {'title':'MDN: Overview of HTTP','url':'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview'},
        'url_parts': {'title':'MDN: What is a URL?','url':'https://developer.mozilla.org/en-US/docs/Learn_web_development/Howto/Web_mechanics/What_is_a_URL'},
        'http_status': {'title':'MDN: HTTP response status codes','url':'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status'},
        'cookies': {'title':'MDN: Using HTTP cookies','url':'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies'},
        'apis': {'title':'MDN: Introduction to web APIs','url':'https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Client-side_APIs/Introduction'},
        'input_validation': {'title':'OWASP: Input validation','url':'https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html'},
        'safe_output': {'title':'OWASP: Cross-site scripting prevention','url':'https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html'},
    }
    for key, source in new_sources.items():
        sources.setdefault(key, source)
    def add(id, title, slug, intro, points, example, takeaway, q, options, answer, why, refs, review, diagram):
        path=id.rsplit('-',1)[0]
        lesson(id,path,title,intro,points,example,takeaway,q,options,answer,why,refs)
        slugs[id]=slug
        practice[id]=dict(question=review[0],options=review[1],answer=review[2],explanation=review[3])
        kind,heading,context,items,headers=diagram
        visuals[id]=dict(kind=kind,title=heading,context=context,items=items,headers=headers,caption=takeaway,question=q,answer=why)

    add('systems-1','What an operating system does','operating-system-foundations',
        'Your apps need memory, processor time, files, and devices. The operating system coordinates that work and enforces many of the boundaries between users and programs.',
        [('Separate the layers','Hardware is the physical equipment. The operating system manages its use. Applications ask the operating system for services, such as opening a file.'),
         ('Know which environment you are using','Windows, macOS, and Linux share many concepts but use different tools and conventions. Our practice terminal models a small Linux environment; its output is fictional.'),
         ('A window is not the whole computer','A graphical desktop and a command-line shell are ways to interact with a system. A terminal is a text interface; the shell interprets commands. Closing one window does not necessarily stop background work.')],
        'At Harbor Books, a browser and a backup service run on the same workstation. The browser has a visible window; the backup service does not need one. Both still rely on the operating system.',
        'Identify the system and the account before interpreting what a tool tells you.',
        'What coordinates memory, files, and processor use for running applications?',
        ['A website bookmark','The operating system','The monitor brightness setting','A document title'],1,
        'The operating system provides and manages resources that applications use. A desktop or terminal is an interface to parts of that system.', ['processes','terminal_intro'],
        ('You close a browser window. What can you conclude about a separate backup service?', ['It has certainly stopped','It has lost all permissions','It may still be running; inspect it separately','It has become a browser tab'],2,'A separate background service does not depend on that browser window staying open.'),
        ('flow','Three layers, different jobs','Opening a file is a useful example.', [('Application','Requests access to a file.'),('Operating system','Checks access and manages the read.'),('Hardware','Storage provides the requested bytes.')],None))

    add('systems-2','Files, folders, and paths','files-folders-and-paths',
        'A path tells a tool where to look. Knowing where you are prevents the easy mistake of inspecting the wrong file with the right name.',
        [('Start from your location','A working directory is the folder a command starts from. In the practice terminal, pwd displays it and ls lists its contents.'),
         ('Read the route','An absolute Linux path starts at /, such as /home/learner/cases. A relative path starts from the current directory. The .. component means the parent directory.'),
         ('Navigate without changing the evidence','cd changes your working directory. It does not move files. File names can be case-sensitive, so cases and Cases may refer to different things.')],
        'You are in /home/learner. The command cd cases takes you into /home/learner/cases. From there, cat brief.txt reads that folder’s brief. A file called brief.txt elsewhere would be a different file.',
        'Check the working directory, then read the path from the right starting point.',
        'From /home/learner, what does cd cases change?',
        ['The contents of every case file','The name of your account','The working directory to /home/learner/cases','The ownership of the folder'],2,
        'cd changes the shell’s working directory. It does not edit, rename, or transfer ownership of the files.', ['terminal','coreutils'],
        ('You are in /home/learner/cases. Where does cd .. take you?', ['/home/learner','/var/log','/home/learner/cases/..txt','It deletes cases'],0,'.. names the parent directory. Navigation does not delete the child directory.'),
        ('evidence','Read a path from left to right','Example absolute path: /home/learner/cases/brief.txt.', [('Root','/','The starting point of this file-system tree.'),('Directories','home → learner → cases','Each component narrows the location.'),('File','brief.txt','The particular file inside cases.')],None))

    add('systems-3','Users, groups, and administrator access','users-groups-and-permissions',
        'A program runs with an identity and a set of permissions. Having a file’s name does not mean your account can read or change it.',
        [('Inspect the identity','whoami shows the current account name in our terminal. Groups collect accounts for permission assignment. The lab’s learner account belongs to the analysts group.'),
         ('Read a simple permission listing','For a regular file, rw-r----- gives the owner read and write, the group read, and others no access. The initial - in ls -l means a regular file; d means a directory. Directory permission meanings differ.'),
         ('Keep elevation deliberate','Administrative access can affect more of the system. A permission error is a reason to check the approved task and access, not to automatically grant yourself more power. Real systems can also have ACLs and additional controls.')],
        'The practice file auth.log belongs to root and the analysts group with mode rw-r-----. Learner can read it through group access but cannot edit it. That is enough to investigate a copy of the log.',
        'Match the account, group, and requested action to the actual permission.',
        'For the regular file rw-r----- owned by root:analysts, what does group access permit?',
        ['Read and write','Read only','Execute and delete anything','No access under any circumstances'],1,
        'The middle three bits are r--, so the group has read permission. This simplified example assumes directory access and no other restrictions.', ['file_modes','access'],
        ('A training task returns “Permission denied.” What is the best next move?', ['Disable all access checks','Use an unknown admin password','Check the file, account, and approved access needed for the task','Make every file world-writable'],2,'Understand the denied operation and follow the approved access process. More privilege is not automatically the right fix.'),
        ('matrix','Read the three permission groups','Regular file: -rw-r----- root analysts auth.log.', [['Owner: root','rw-','Read and write'],['Group: analysts','r--','Read'],['Others','---','No file access']],['Who','Bits','Meaning']))

    add('systems-4','Processes and background services','processes-and-services',
        'A program stored on disk and a running instance of that program are different things. A process is a running instance with an identity, resources, and a process ID.',
        [('Read a snapshot','A process list shows what was running when it was collected. Our simplified ps output includes PID, owner, and command. A PID is a local identifier, not a permanent identity for software.'),
         ('Notice the owner and purpose','A background service may run under a dedicated account. Its name alone does not establish whether it is legitimate; compare its role, location, parent, and activity with expectations.'),
         ('Observe before intervening','Stopping a process can interrupt important work. In this lab you only inspect. In a real investigation, follow the response process and your authority before changing system state.')],
        'Harbor Books expects backup-agent to run under the backup account. The process list supports that observation. It does not establish that the latest backup succeeded; the job result is separate evidence.',
        'A process list is a starting point. Check identity, purpose, and related evidence before acting.',
        'A process named backup-agent is running. What does that establish?',
        ['Every backup restored successfully','The process is definitely safe','Its password is strong','That process was running in the snapshot'],3,
        'A running process is not proof of a successful job or trustworthy behavior. Review the relevant job result and context.', ['processes','logs'],
        ('Two devices show PID 240. Must that be the same program?', ['Yes, PIDs are global software IDs','No, a PID identifies a process within its system and lifetime','Yes, unless the owners differ','Only if both have a browser'],1,'PIDs are system-local and may be reused. Correlate the device, time, owner, and other process evidence.'),
        ('matrix','Read a process snapshot','Fictional workstation. These are observations, not verdicts.', [['102','learner','shell'],['240','backup','backup-agent'],['318','learner','browser']],['PID','Owner','Command']))

    add('systems-5','Your first terminal commands','first-terminal-commands',
        'The terminal becomes less mysterious when each command has one clear job. Start with commands that let you observe before you change anything.',
        [('Read the command as a sentence','In cat brief.txt, cat is the command and brief.txt is its argument. In ls -l, -l is an option requesting a longer listing.'),
         ('Build a small toolkit','Use pwd to locate yourself, ls to list, cd to navigate, and cat to display a short text file. Use help in this simulation to see exactly which forms it supports.'),
         ('Understand before pasting','Real shells can modify files and run programs. Do not paste unfamiliar command chains into a real machine. Our lab supports only a small set of inspection commands, with no installation or access to your files.')],
        'Your task is to read the Harbor Books case brief. You check pwd, list the current folder, enter cases, and read brief.txt. Each result tells you what to do next; no copied “magic command” is needed.',
        'Locate, list, navigate, read. Let the output guide your next step.',
        'Which command displays a short text file in this lab?',
        ['cat brief.txt','cd brief.txt','pwd brief.txt','ls --delete brief.txt'],0,
        'cat displays the file’s contents. cd changes directory, while pwd shows your current directory.', ['coreutils','terminal_intro'],
        ('What does -l do in ls -l?', ['Names a folder called l','Requests a longer listing','Logs out the current user','Changes every permission'],1,'It is an option for a long listing. Options change how a command behaves; check their meaning before using them.'),
        ('flow','Let one observation lead to the next','A small, repeatable reading workflow.', [('pwd','Confirm the current folder.'),('ls → cd cases','Locate the case directory and enter it.'),('cat brief.txt','Read the brief without editing it.')],None))

    add('systems-6','Finding clues in a log file','finding-clues-in-logs',
        'A useful log search answers a specific question. Here you will find failed sign-ins, then read the surrounding records before deciding what the result means.',
        [('Search a copy with a clear purpose','In our fictional lab, grep FAILED /var/log/auth.log selects lines containing FAILED. With traditional syslog file logging, Debian and Ubuntu use /var/log/auth.log for authentication messages, while Red Hat Enterprise Linux uses /var/log/secure. The exact location depends on the system’s logging configuration. The simulator matches literal text and is case-sensitive. Real grep also supports patterns and options.'),
         ('Keep the surrounding story','A filtered view can hide successful sign-ins and other context. Read the full small sample too. Retain timestamps, account names, source, and outcome when documenting an observation.'),
         ('Separate observation from conclusion','Two failures followed by a success warrant context. They could reflect a mistyped password or misuse. A short sample does not establish who was at the keyboard or what happened outside the time window.')],
        'The sample has failures for jlee at 09:02 and 09:03 UTC, then a success at 09:04 from the same documentation address. You record that sequence and ask whether the activity was expected. You do not label it a confirmed breach.',
        'Filter to find a lead, then widen the view to test what it means.',
        'Your search returns two failed sign-ins. What should you do before calling it a breach?',
        ['Delete the matching lines','Assume the account is safe','Read related events and verify the account activity','Stop every process'],2,
        'The failures are observations. Surrounding successes, account context, and collection coverage help test explanations.', ['grep','logs','debian_auth_log','ubuntu_log_files','rhel_log_files'],
        ('A search for FAILED returns no lines. What is justified?', ['There were no security events anywhere','Every login succeeded','The account was never used','No lines in this searched sample matched that case-sensitive text'],3,'No matches describes the search result. Check the source, time window, wording, and completeness before a wider conclusion.'),
        ('timeline','A search hit is only part of the sequence','Fictional auth.log, October 8, 2026. All times UTC.', [('09:02','FAILED · jlee','Source 192.0.2.18'),('09:03','FAILED · jlee','Same example source'),('09:04','SUCCESS · jlee','Needs context; not proof of who signed in')],None))

    add('web-1','Follow a request from browser to server','browser-to-server-requests',
        'A page can feel like one object, but loading it often involves many conversations. A browser asks for resources; servers respond with content or an outcome.',
        [('Start with a resource','The browser may request an HTML document, then its style sheets, scripts, and images. A page can also request more data after it appears.'),
         ('Separate both sides','Browser code runs on the visitor’s device. Server code handles requests on the service side. The browser interface can be changed by a visitor, so it cannot be the only place a security rule is enforced.'),
         ('Follow the answer back','A response has a status and may include content. A successful document request does not promise that every later resource request will succeed.')],
        'The fictional Harbor Books catalog loads, but one cover image is missing. The catalog request can succeed while a separate image request fails. Inspecting each exchange helps locate the problem.',
        'Follow each request and response separately. One page can depend on many exchanges.',
        'A page loads but an image does not. Which explanation is plausible?',
        ['The image uses a separate request that failed','All resources always share one outcome','The entire operating system stopped','The browser must have no internet connection'],0,
        'A document and its images can be fetched separately. Inspect the failed resource’s exchange instead of assuming the whole page failed.', ['http'],
        ('Where must the app enforce a rule protecting private server data?', ['Only in the button color','Only in the page title','At the server handling access to that data','Only in a hidden menu'],2,'A visitor can alter the interface or make a request another way. The server must enforce access.'),
        ('flow','A round trip behind the page','Simplified exchange after the connection is established.', [('Browser → server','GET /catalog asks for the catalog.'),('Server','Handles the request and chooses a response.'),('Server → browser','200 OK with HTML; the browser displays it.')],None))

    add('web-2','Read URLs, headers, and status codes','urls-headers-and-status-codes',
        'A web exchange is easier to understand when you separate the address, the metadata, and the response. Each answers a different question.',
        [('Read the address in parts','In https://harbor.example/catalog?topic=security#featured, https is the scheme, harbor.example is the host, /catalog is the path, and topic=security is the query. The fragment featured is handled in the browser and is not sent as part of the HTTP request target.'),
         ('Look at the metadata','Headers describe a request or response. Accept can indicate desired formats; Content-Type describes the body’s format. Headers and query values are not substitutes for permission checks.'),
         ('Interpret the status in context','200 means this request succeeded. 401 indicates missing or invalid authentication credentials; 403 means the server refuses access. 404 can mean a resource is absent, or be used to avoid revealing a protected resource.')],
        'The lab returns 200 with JSON for book 42 and 404 for book 404. You can see the same request method and host with a different resource path and outcome.',
        'Read the target, headers, and status together before explaining the result.',
        'Which part of /catalog?topic=security#featured is not sent in the HTTP request target?',
        ['The path /catalog','The query topic=security','Both the path and query','The fragment #featured'],3,
        'The browser handles the fragment locally. The path and query are part of this request target.', ['url_parts','http_status','http'],
        ('A server replies 403. What does that status mean?', ['The request always succeeded','The server is refusing access','DNS certainly failed','The visitor must be the administrator'],1,'403 describes a refusal. Inspect the app’s policy and context instead of assuming it is a connection failure.'),
        ('matrix','Read three useful status codes','These labels describe the response, not a security verdict.', [['200','OK','The request succeeded'],['401','Unauthorized','Valid authentication is required'],['403','Forbidden','The server refuses access']],['Code','Label','Interpretation']))

    add('web-3','Cookies, sessions, and staying signed in','cookies-and-sessions',
        'You usually do not type a password for every page. Many applications use a session identifier so later requests can be associated with an authenticated session.',
        [('Follow the identifier','A server can set a session cookie. The browser sends matching cookies on later requests under the cookie rules. The service validates the session; a cookie’s presence alone does not make it valid.'),
         ('Protect the session','A session identifier can be sensitive. Secure limits cookie transmission to secure connections; HttpOnly prevents access through document.cookie; SameSite helps constrain cross-site sending. These controls have different jobs and do not replace other defenses.'),
         ('Check both ends of sign-out','A cookie can outlast the server-side session it refers to. Expired or revoked sessions must be rejected. Ending a session does not erase files already downloaded.')],
        'The lab’s session demo-lee is first active, then revoked. Both requests can carry the same fictional cookie text, but only the active session is accepted. No real sign-in or cookie is created by the exercise.',
        'Staying signed in depends on a valid session, not simply on possessing some cookie text.',
        'A request includes a cookie for a session the server has revoked. What should happen?',
        ['The cookie automatically wins','The old session should be rejected','All local downloads are erased','The user receives administrator access'],1,
        'The server must check whether the session is still valid. Revocation changes the server’s acceptance of that session.', ['cookies','session_security'],
        ('What is the specific job of an HttpOnly cookie flag?', ['Encrypt every downloaded file','Grant access to every API','Prevent scripts from reading the cookie through document.cookie','Replace the server’s session validation'],2,'HttpOnly restricts script access to the cookie. Other cookie protections and server checks still have separate roles.'),
        ('compare','Same cookie text. Different session state.','Fictional requests to /api/me.', [('Active session','Server recognizes demo-lee and returns the permitted profile.'),('Revoked session','Server rejects demo-lee even if the browser still sends it.')],None))

    add('web-4','How applications communicate through APIs','understanding-web-apis',
        'An API is an interface that lets software ask other software to do something. Here we focus on an HTTP API: a web page requests structured data from a service.',
        [('Identify the operation','An endpoint is an address for an API operation. GET /api/books/42 asks this fictional API for one book. Other operations may use methods such as POST and can change data.'),
         ('Read the structured result','JSON represents values using named fields, arrays, and objects. A page can use a returned title field to update what you see. An API response does not have to be a complete HTML page.'),
         ('Keep the security checks','APIs need the same care about authentication, authorization, and input as visible pages. A hard-to-guess address or an endpoint omitted from a menu is not protection.')],
        'Harbor Books returns {"id":42,"title":"Small Steps in Security"} as an example body. The browser displays the title. Requesting a different book changes the resource being requested, not the caller’s permission.',
        'An API is another doorway to application behavior. Check the caller and the requested operation.',
        'What can an HTTP API return for a web page to use?',
        ['Only a screenshot','Only a password','Structured data such as JSON','Only a full operating system'],2,
        'A page can read fields from structured data and update its interface. APIs may use other formats too.', ['apis','http','access'],
        ('An API endpoint is absent from every menu. Is that enough to protect its private data?', ['No; the endpoint must still enforce access','Yes; no visitor can make a request','Yes; JSON is automatically private','Only if the address is long'],0,'Clients can request endpoints without clicking a menu. Enforce access on the service side.'),
        ('evidence','Read a small API response','Fictional response for GET /api/books/42.', [('Status','200 OK','This operation succeeded.'),('Content-Type','application/json','The body is structured JSON data.'),('Body field','title: Small Steps in Security','The interface can use this value as text.')],None))

    add('web-5','Logging in does not grant every permission','server-side-authorization',
        'Authentication establishes a claimed identity. Authorization decides whether that identity can do this particular thing to this particular resource.',
        [('Check the object as well as the role','A signed-in learner may read their own private note without being allowed to read another learner’s note. Changing a note ID in a request must not bypass that boundary.'),
         ('Enforce the rule on every request','The server must check access even when the interface hides a button. Use the application’s approved policy, including resource ownership or other relationships, rather than trusting an ID or role supplied by the browser.'),
         ('Test both sides of the boundary','A useful check demonstrates the intended access and a denied request outside it. An allowed read alone does not show that another person’s data stays private.')],
        'In the lab, Lee owns note 17 and Maya owns note 18. Both requests arrive with Lee’s valid session. The server returns Lee’s note but refuses the other one without including its contents.',
        'A valid sign-in is only the start. Check permission for the specific action and resource.',
        'Lee changes /api/notes/17 to /api/notes/18, which belongs to Maya. What must the server do?',
        ['Trust the new number','Allow it because Lee is signed in','Only hide the link next time','Check the policy and deny Lee’s unauthorized read'],3,
        'The example policy allows an owner to read their own private note. Lee’s session does not authorize access to Maya’s note.', ['access'],
        ('Which test gives stronger evidence for an owner-only note policy?', ['Only check that Lee can read Lee’s note','Check Lee’s allowed read and Lee’s denied read of Maya’s note','Rename the notes folder','Make the IDs longer and skip access tests'],1,'Verify the allowed case and the boundary. Identifier complexity cannot replace authorization.'),
        ('branches','One identity. Two access decisions.','Lee is signed in. This fictional policy permits owners to read their own notes.', [('Note 17','Allow','Owner is Lee. Return the permitted content.'),('Note 18','Deny','Owner is Maya. Do not return her note content.')],None))

    add('web-6','Treat application input as untrusted','untrusted-input-and-safe-output',
        'A form field is a suggestion to the browser, not a promise to the server. Applications need rules for what they accept and safe handling for where the values go next.',
        [('Validate for the actual task','Our fictional reservation accepts a whole-number quantity from 1 to 5. A server must enforce that rule even if the page shows a number picker. Rejecting an invalid quantity helps preserve the business rule.'),
         ('Keep data separate from instructions','A note containing <b>Hello</b> can be displayed as literal text. Do not treat a visitor’s text as trusted HTML. Use context-appropriate output handling; database queries need their own protection, such as parameterized queries.'),
         ('Do not ask one defense to do everything','Input validation does not replace output encoding, authorization, or safe database access. Text that is valid for one field can still be unsafe if interpreted as code somewhere else.')],
        'Try a quantity of 9 in the lab: the fictional server refuses it. Then reserve 2 with the note <b>Hello</b>. The request succeeds, and the note appears literally, including its brackets. It does not turn into page markup.',
        'Validate the meaning of input and keep it as data wherever it travels.',
        'A browser number field limits quantity to 5. What should the server do?',
        ['Apply its own quantity rule to the received value','Trust every browser request','Only check the field’s color','Skip validation for signed-in users'],0,
        'A visitor can send values outside the interface’s limits. The server must validate the received value itself.', ['input_validation','safe_output'],
        ('A visitor’s note includes HTML-like text. How should a plain-text note view display it?', ['Run it as a script','Interpret every tag as trusted HTML','Render it as text using safe output handling','Remove the permission checks'],2,'Treat the note as data. Safe text rendering avoids interpreting that text as page instructions.'),
        ('flow','Three separate boundaries','Fictional reservation: quantity 2, note <b>Hello</b>.', [('Validate','Accept only a whole-number quantity from 1 to 5.'),('Authorize','Check that this caller may make the reservation.'),('Display safely','Show the note as text, including its brackets.')],None))

    scenes['systems-1']=('A file request travels through the system',['Application','Operating system','Hardware'],[
        ('Ask for the file',0,'Open request','The application asks to open a file on behalf of the current account.'),
        ('Check the boundary',1,'Access check','The operating system evaluates access under its security model.'),
        ('Read from hardware',2,'Permitted read','If access is permitted, the operating system reads the requested content from storage hardware.'),
        ('Return the result',0,'Result or error','The application receives content or an error. A request is not automatically an allowed read.')])
    scenes['web-3']=('After the first sign-in',['Browser','Session check','Application'],[
        ('Send the identifier',0,'Session cookie','The browser includes a matching cookie on a later request. This is a simplified session example.'),
        ('Validate the session',1,'Still active?','The server checks that the session is recognized and has not expired or been revoked.'),
        ('Check access and respond',2,'Allowed or refused','A valid session still needs authorization for the operation and resource. The server returns permitted content or refuses the request. Possessing cookie text alone is not enough.')])
