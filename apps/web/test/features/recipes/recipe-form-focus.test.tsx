import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { emptyDraft } from '../../../src/features/recipes/recipe-draft';
import { RecipeFormView } from '../../../src/features/recipes/recipe-form-view';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';

// What a person does can come before React has finished with the paint that they are looking at, as on
// a slow phone. Testing Library waits for that by itself, so this test draws the page without it.

const react = globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean };

beforeEach(() => {
  react.IS_REACT_ACT_ENVIRONMENT = false;
});

afterEach(() => {
  react.IS_REACT_ACT_ENVIRONMENT = true;
  document.body.replaceChildren();
});

function Page() {
  const [draft, setDraft] = useState(emptyDraft);
  return (
    <RecipeFormView
      editing={false}
      isPublic={false}
      draft={draft}
      onChange={setDraft}
      photoSrc={null}
      photoLost={false}
      onChoosePhoto={vi.fn()}
      onRemovePhoto={vi.fn()}
      onBrokenPhoto={vi.fn()}
      errors={{}}
      refusals={0}
      purpose="save"
      working={false}
      needsReview={false}
      search={() => Promise.resolve([])}
      onSave={vi.fn()}
      onReview={vi.fn()}
    />
  );
}

it('goes to the new step also when the button is pressed as soon as the form shows', async () => {
  const container = document.body.appendChild(document.createElement('div'));
  const root = createRoot(container);
  const shown = new Promise<void>((resolve) => {
    new MutationObserver((_, observer) => {
      observer.disconnect();
      resolve();
    }).observe(container, { childList: true });
  });
  root.render(
    <AppIntlProvider>
      <Router hook={memoryLocation({ path: '/recipes/new' }).hook}>
        <ScreenFocus>
          <Page />
        </ScreenFocus>
      </Router>
    </AppIntlProvider>,
  );
  await shown;

  const add = [...container.querySelectorAll('button')].find(
    (button) => button.textContent === 'Añadir un paso',
  );
  add?.click();

  await vi.waitFor(() => {
    expect(container.querySelectorAll('textarea')).toHaveLength(2);
  });
  expect(document.activeElement).toBe(container.querySelectorAll('textarea')[1]);
  root.unmount();
});
