import { CurrencyPipe } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  createMicroAppNavigationRequestEvent,
  type ShellContextV1,
} from '@micro-frontend-lit/micro-app-contract';
import { createCartClearRequestEvent } from '@micro-frontend-lit/micro-app-contract/commerce';

import { parseOrderCheckoutAppData } from './app-data';
import { MICRO_APP_HOST } from './micro-app-host';
import { findProduct } from './products';

interface OrderLine {
  productId: string;
  name: string;
  quantity: number;
  /** Undefined when this app does not know the product. */
  total?: number;
}

interface PlacedOrder {
  email: string;
  itemCount: number;
  total: number;
}

// In the order they appear on the page.
const fields = ['name', 'email', 'address'] as const;

const notBlank = Validators.pattern(/\S/u);

@Component({
  selector: 'checkout-page',
  imports: [CurrencyPipe, ReactiveFormsModule],
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.css',
  encapsulation: ViewEncapsulation.ShadowDom,
})
export class CheckoutComponent {
  readonly shellContext = input.required<ShellContextV1>();
  readonly appData = input<unknown>();

  private readonly host = inject(MICRO_APP_HOST);
  private readonly injector = inject(Injector);
  private readonly title =
    viewChild.required<ElementRef<HTMLHeadingElement>>('title');
  private readonly formElement =
    viewChild<ElementRef<HTMLFormElement>>('formElement');

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, notBlank]],
    email: ['', [Validators.required, Validators.email]],
    address: ['', [Validators.required, notBlank]],
  });
  protected readonly placedOrder = signal<PlacedOrder | undefined>(undefined);
  protected readonly orderError = signal('');

  protected readonly user = computed(() => this.shellContext().identity.user);

  protected readonly cart = computed(
    (): { lines: OrderLine[]; error?: string } => {
      try {
        const { cart } = parseOrderCheckoutAppData(this.appData());

        return {
          lines: cart.items.map(({ productId, quantity }) => {
            const product = findProduct(productId);

            return {
              productId,
              quantity,
              name: product?.name ?? productId,
              total: product && (product.priceInCents * quantity) / 100,
            };
          }),
        };
      } catch (error) {
        return {
          lines: [],
          error: error instanceof Error ? error.message : String(error),
        };
      }
    },
  );
  protected readonly total = computed(() =>
    this.cart().lines.reduce((sum, line) => sum + (line.total ?? 0), 0),
  );
  protected readonly hasUnknownPrice = computed(() =>
    this.cart().lines.some((line) => line.total === undefined),
  );

  constructor() {
    effect(() => {
      const user = this.user();

      if (!user) {
        // Do not leave one person's details for the next.
        this.form.reset();
        return;
      }

      // Fill in what the shell knows, but keep anything already typed.
      for (const field of ['name', 'email'] as const) {
        const control = this.form.controls[field];

        if (control.pristine) {
          control.setValue(user[field]);
        }
      }
    });
  }

  protected isInvalid(field: (typeof fields)[number]): boolean {
    const control = this.form.controls[field];
    return control.invalid && control.touched;
  }

  protected placeOrder(): void {
    const invalidField = fields.find(
      (field) => this.form.controls[field].invalid,
    );

    if (invalidField) {
      this.form.markAllAsTouched();
      this.formElement()
        ?.nativeElement.querySelector<HTMLElement>(`#${invalidField}`)
        ?.focus();
      return;
    }

    // Read the order first: the shell empties the cart while handling the request.
    const order: PlacedOrder = {
      email: this.form.controls.email.value,
      itemCount: this.cart().lines.reduce((sum, line) => sum + line.quantity, 0),
      total: this.total(),
    };

    // A real app would send the order to its server here, before clearing the cart.
    if (!this.host.dispatchEvent(createCartClearRequestEvent())) {
      this.orderError.set('Your order could not be placed.');
      return;
    }

    this.orderError.set('');
    this.placedOrder.set(order);
    // The submit button is gone, so move focus somewhere predictable.
    afterNextRender(() => this.title().nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected goTo(path: '/cart' | '/products'): void {
    this.host.dispatchEvent(createMicroAppNavigationRequestEvent(path));
  }
}
