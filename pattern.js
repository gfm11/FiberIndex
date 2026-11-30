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
    if (stitchNumber > 0) {
      stitchNumber -= 1;
    } else if (rowIndex > 0) {
      rowIndex -= 1;
      stitchNumber = rows[rowIndex].stitchCount;
    }
    render();
  }

  document.addEventListener('keydown', (event) => {
    if (event.code !== 'Space' && event.code !== 'ArrowRight' && event.code !== 'ArrowDown'
        && event.key.toLowerCase() !== 'u' && event.code !== 'ArrowLeft' && event.code !== 'ArrowUp'
    ) {
      return;
    }

    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || target.matches('input, textarea, select'))
    ) {
      return;
    }

    event.preventDefault();
    if (!event.repeat) {
      if (event.code === 'Space' || event.code === 'ArrowRight' || event.code === 'ArrowDown') {
        advance();
      }else if ( event.key.toLowerCase() === 'u' ||event.code === 'ArrowLeft' || event.code === 'ArrowUp') {
        setBack();
      }
    }
  });

  render();
});
