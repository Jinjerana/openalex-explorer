import { afterEach, beforeEach } from 'vitest';

/** jsdom does not implement `showModal()` and `close()`. Call inside `describe` to replace them. */
export function stubDialog(): void {
  const proto = HTMLDialogElement.prototype;
  const { showModal, close } = proto;

  beforeEach(() => {
    proto.showModal = function () {
      this.open = true;
    };
    proto.close = function () {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
  });

  afterEach(() => {
    proto.showModal = showModal;
    proto.close = close;
  });
}
