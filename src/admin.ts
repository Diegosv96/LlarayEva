/**
 * Keeps the level selector away from the children, nothing more. The game is a public page,
 * so nothing secret may ever depend on this. The password itself is not in the code.
 */
const SALT = '5d119693b770042ed7bdc28607657c9e';
const HASH = '94726ddb8efb5f8cf7dfbc0041f2c21c3620daa6d76ed51b936d539571814f85';
const ROUNDS = 600_000;

const bytes = (hex: string) => Uint8Array.from(hex.match(/../g)!, (pair) => parseInt(pair, 16));

export async function isAdminPassword(password: string): Promise<boolean> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const made = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(SALT), iterations: ROUNDS }, key, 256,
  );
  return [...new Uint8Array(made)].map((b) => b.toString(16).padStart(2, '0')).join('') === HASH;
}

/** The window that asks for the password, and whether it has been given. */
export class Admin {
  on = false;

  constructor(private readonly dialog: HTMLDialogElement, private readonly changed: () => void) {
    const form = dialog.querySelector('form')!;
    const field = dialog.querySelector('input')!;
    const message = dialog.querySelector<HTMLElement>('[role="status"]')!;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      message.textContent = 'Comprobando…';
      const right = await isAdminPassword(field.value.trim()).catch(() => false);
      if (!dialog.open) return;
      message.textContent = right ? '' : 'Esa no es la contraseña';
      field.value = '';
      if (right) {
        this.on = true;
        dialog.close();
        changed();
      } else field.focus();
    });
    dialog.querySelector('.cancel')!.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      field.value = '';
      message.textContent = '';
    });
  }

  get asking(): boolean {
    return this.dialog.open;
  }

  /** Asks for the password, or leaves admin mode. */
  toggle(): void {
    if (!this.on) {
      this.dialog.showModal();
      return;
    }
    this.on = false;
    this.changed();
  }
}
