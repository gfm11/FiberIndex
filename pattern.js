document.addEventListener('DOMContentLoaded', () => {
  const rows = [];
  const paragraphs = document.querySelectorAll('p');

  paragraphs.forEach((paragraph) => {
    const stitchDetails = paragraph.querySelector('span[value]');
    const label = paragraph.textContent.match(/Row\s+(\d+)(?:\s*-\s*(\d+))?:/i);

    if (!stitchDetails || !label) {
      return;
    }

    const firstRow = Number(label[1]);
    const lastRow = label[2] ? Number(label[2]) : firstRow;
    const stitchCount = Number(stitchDetails.getAttribute('value'));

    if (
      !Number.isInteger(firstRow) ||
      !Number.isInteger(lastRow) ||
      lastRow < firstRow ||
      !Number.isInteger(stitchCount) ||
      stitchCount < 1
    ) {
      throw new Error(`Invalid row or stitch count: ${paragraph.textContent.trim()}`);
    }

    for (let rowNumber = firstRow; rowNumber <= lastRow; rowNumber += 1) {
      rows.push({
        number: rowNumber,
        stitchCount,
        paragraph
      });
    }
  });

  if (rows.length === 0) {
    throw new Error('No pattern rows with stitch counts were found.');
  }

  const progress = document.createElement('span');
  progress.className = 'row-stitch-count';
  progress.setAttribute('role', 'status');
  progress.setAttribute('aria-live', 'polite');

  let rowIndex = 0;
  let stitchNumber = 0;
  let complete = false;
  let rowShortcutHeld = false;

  function render() {
    const row = rows[rowIndex];
    paragraphs.forEach((paragraph) => {
      paragraph.classList.remove('pattern-current-row');
      paragraph.removeAttribute('aria-current');
    });
    row.paragraph.classList.add('pattern-current-row');
    row.paragraph.setAttribute('aria-current', 'step');
    row.paragraph.append(progress);

    if (complete) {
      progress.textContent = ' ';
      return;
    }

    progress.textContent = `- stitch ${stitchNumber} of ${row.stitchCount}`;
  }

  function advance() {
    if (stitchNumber < rows[rowIndex].stitchCount) {
      stitchNumber += 1;
    } else if (rowIndex < rows.length - 1) {
      rowIndex += 1;
      stitchNumber = 1;
    } else {
      complete = true;
    }

    render();
  }

  function setBack() {
    if (stitchNumber > 1) {
      stitchNumber -= 1;
    } else if (rowIndex > 0) {
      rowIndex -= 1;
      stitchNumber = rows[rowIndex].stitchCount;
    }
    render();
  }

  function advanceRow() {
    if (rowIndex < rows.length - 1) {
      rowIndex += 1;
      stitchNumber = 0;
      complete = false;
    }
    render();
  }

  function setBackRow() {
    if (rowIndex > 0) {
      if (stitchNumber === 0) {
        rowIndex -= 1;
        stitchNumber = 0;
        complete = false;
      }else {
        stitchNumber = 0;
        complete = false;
      }
      
    }
    render();
  }

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || target.matches('input, textarea, select'))
    ) {
      return;
    }

    if (event.code === 'KeyR') {
      rowShortcutHeld = true;
      return;
    }

    const isForwardKey =
      event.code === 'Space' ||
      event.code === 'ArrowRight' ||
      event.code === 'ArrowDown';
    const isBackKey =
      event.key.toLowerCase() === 'u' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowUp';

    if (!isForwardKey && !isBackKey) {
      return;
    }

    event.preventDefault();
    if (!event.repeat) {
      if (rowShortcutHeld && event.code === 'ArrowRight') {
        advanceRow();
      } else if (rowShortcutHeld && event.code === 'ArrowLeft') {
        setBackRow();
      } else if (isForwardKey) {
        advance();
      } else {
        setBack();
      }
    }
  });

  document.addEventListener('keyup', (event) => {
    if (event.code === 'KeyR') {
      rowShortcutHeld = false;
    }
  });

  window.addEventListener('blur', () => {
    rowShortcutHeld = false;
  });

  render();
});
