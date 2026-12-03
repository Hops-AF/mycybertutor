"""Day 15: minimize what goes into AI chats and inspect shared links."""


def extend(lesson, paths, sources, slugs, practice, visuals, scenes):
    sources.update({
        'ai_prompt_privacy': {
            'title': 'NCSC: ChatGPT and large language models, privacy risks',
            'url': 'https://www.ncsc.gov.uk/blog-post/chatgpt-and-large-language-models-whats-the-risk',
        },
        'ai_chat_sharing': {
            'title': 'OpenAI: Sharing conversations and checking link privacy',
            'url': 'https://help.openai.com/en/articles/7925741-sharing-conversations-and-scheduled-tasks-in-chatgpt',
        },
    })
    lesson_id = 'essentials-13'
    takeaway = 'If you would not post it, pause before you paste it. Use less information, then review the content and audience before sharing a chat.'
    lesson(
        lesson_id, 'essentials', 'Think before you paste into AI',
        'An AI chat can feel like a private notebook. What happens to your input depends on the service, account, and settings. Sharing a conversation link can give other people access to information you entered earlier.',
        [
            ('Give the task less information',
             'Keep passwords, recovery codes, API keys, identity documents, and confidential information out of public AI chats. For work, use only approved tools and follow the rules for the data involved. A useful answer often needs much less context than a whole document.'),
            ('Rewrite before you paste',
             'Ask for help with a fictional example or replace private details with placeholders. Removing only a name may leave identifying details in an address, attachment, or surrounding story. Check the input yourself before sending it.'),
            ('Inspect the shared preview and audience',
             'Review everything the link includes, including earlier messages, responses, and files. Sharing rules vary: personal ChatGPT links can be opened by anyone with the link, while managed workspace links have workspace restrictions. A training preference does not change a link’s audience.'),
            ('Respond if you already exposed something',
             'Remove the shared link using the service’s controls, but do not assume this removes copies others saved. If a password or API key was exposed, change or revoke it through the official service. Report work information exposure to your security team promptly.'),
        ],
        'In the Day 15 Short, Leo pastes personal details into an AI chat to improve his writing, then shares the conversation link. The privacy problem travels with the chat. For our fictional practice, he can instead start a clean request: “Write a short introduction for a beginner learning cybersecurity. Use placeholders for personal details.” He previews the result before sharing it.',
        takeaway,
        'You want an AI assistant to polish an introduction containing your home address and a customer’s private details. What is the best approach?',
        ['Paste everything, then turn off model training',
         'Use a new request with fictional placeholders and no confidential details, following your workplace’s rules',
         'Remove your name but leave the address and customer record',
         'Share the original chat only with a friend, without checking the preview'],
        1,
        'Reduce the information before you submit it. A training setting is separate from sharing, and removing one name does not remove the other sensitive details.',
        ['ai_prompt_privacy', 'ai_chat_sharing', 'secrets'],
    )
    slugs[lesson_id] = 'ai-chat-privacy-and-shared-links'
    practice[lesson_id] = dict(
        question='You delete a shared chat link after accidentally including an API key. What should you do next?',
        options=['Assume every copy disappeared',
                 'Post the key again to explain the mistake',
                 'Revoke or rotate the key through the official service and report a work-related exposure',
                 'Only rename the chat'],
        answer=2,
        explanation='Removing a link helps stop access through that link, but saved copies can remain. Treat an exposed key as compromised and replace it through the service’s official controls.',
    )
    visuals[lesson_id] = dict(
        kind='evidence', title='A useful prompt can carry less',
        context='Fictional task: help Leo write a short introduction. No real personal information is needed for this exercise.',
        items=[('01', 'Leave private details out', 'A home address, customer record, password, or API key does not belong in this writing task.'),
               ('02', 'Keep the useful context', '“A beginner learning cybersecurity” gives the assistant a topic without a private profile.'),
               ('03', 'Check before you share', 'Inspect the complete shared preview and who can open the link. Earlier input may be included.')],
        caption='Less input. A useful answer. A deliberate sharing decision.',
        question='Does turning off model training make a personal ChatGPT shared link private?',
        answer='No. Training preferences and shared-link access are separate. Inspect the preview and the link’s audience.',
        headers=None,
    )
    scenes[lesson_id] = (
        'Follow the information before it leaves the chat', ['Draft', 'AI chat', 'Shared link'],
        [
            ('Start with the writing task', 0, 'Polish my intro', 'Leo wants a clearer introduction. The assistant does not need his private profile to help.'),
            ('Reduce the input first', 0, 'Use placeholders', 'He creates a clean request with only the topic and fictional placeholders. Private details stay out.'),
            ('Check what the link includes', 1, 'Read the preview', 'Before sharing, he checks earlier messages, responses, files, and the audience allowed to open the link.'),
            ('Share the clean version deliberately', 2, 'Check the audience', 'He shares only the version he has reviewed. Removing a link later cannot guarantee removal of saved copies.'),
        ],
    )
    for path in paths:
        if path['id'] == 'essentials':
            path['topics'].append('AI chat privacy')
