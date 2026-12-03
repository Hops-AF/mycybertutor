'use strict';

for (const lab of document.querySelectorAll('[data-inbox-page]')) {
  const decision = lab.querySelector('[data-inbox-decision]');
  const result = lab.querySelector('[data-lab-result]');
  const feedback = lab.querySelector('[data-inbox-feedback]');
  const progress = window.MYCT_INBOX;

  function resetVerdict() {
    for (const choice of decision.querySelectorAll('input')) choice.checked = false;
    result.open = false;
    result.hidden = true;
    feedback.textContent = '';
  }

  function showVerdict(correct, saved) {
    feedback.textContent = correct
      ? 'Correct. This was phishing. The saved portal confirms the store sent no password request. ' +
        (saved ? 'Exercise complete and saved in this browser.' : 'Exercise complete for this session.')
      : 'This was phishing. The store sent no password request. Check the saved portal below, then try the other answer.';
    result.hidden = false;
    result.open = true;
  }

  function restoreVerdict() {
    resetVerdict();
    const record=progress?.read();
    if (record?.complete) {
      decision.querySelector('[value="phishing"]').checked=true;
      showVerdict(true,record.saved);
    }
  }

  restoreVerdict();
  decision.addEventListener('change', event => {
    const correct = event.target.value === 'phishing';
    const saved = progress?.record('verify',correct);
    showVerdict(correct,saved);
  });
  document.addEventListener('myct:practice-restore',restoreVerdict);
  lab.querySelector('[data-lab-replay]').addEventListener('click', resetVerdict);
}
