import {Field, PaymentMethod, PlaceOrderButton, ShippingMethod} from '@loki-checkout/checkout-objects';
import {expectReplaced, ExtendedPage, open} from './storefront';

export async function placeOrder(page: ExtendedPage, email?: string) {
    await open(page, 'checkout/', {shell: false});
    if (email) {
        await new Field(page, 'customer.email').fill(email);
    }

    const address: Record<string, string> = {
        'shipping.firstname': 'Ada',
        'shipping.lastname': 'Lovelace',
        'shipping.street-0': 'Teststreet 1',
        'shipping.country_id': 'NL',
        'shipping.postcode': '1012 AB',
        'shipping.city': 'Amsterdam',
        'shipping.telephone': '0612345678',
    };
    for (const [field, value] of Object.entries(address)) {
        await new Field(page, field).fill(value);
    }

    await new ShippingMethod(page, 'flatrate_flatrate').select();
    await new PaymentMethod(page, 'checkmo').select();
    await new PlaceOrderButton(page).clickAndSuccess();
    await expectReplaced(page, {shell: false});
}
