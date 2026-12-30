<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Config;

use FilesystemIterator;
use PHPUnit\Framework\TestCase;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

class ReplacementInventoryTest extends TestCase
{
    private const INVENTORY = [
        'cart' => [
            'layout/loki_theme_checkout_cart_index.xml',
            'templates/cart/totals.phtml',
            'templates/cart/coupon.phtml',
            'templates/cart/shipping.phtml',
            'templates/cart/countries.phtml',
            'templates/cart/minicart.phtml',
            'templates/script/component/cart/minicart.phtml',
            'layout/loki_theme_checkout_cart_configure.xml',
        ],
        'multishipping' => [
            'layout/loki_theme_luma_multishipping.xml',
            'layout/loki_theme_luma_multishipping_address_select.xml',
            'layout/loki_theme_multishipping_checkout_addresses.xml',
            'layout/loki_theme_multishipping_checkout_billing.xml',
            'layout/loki_theme_multishipping_checkout_overview.xml',
            'layout/loki_theme_multishipping_checkout_address_select.xml',
            'layout/loki_theme_multishipping_checkout_address_selectbilling.xml',
            'templates/script/component/multishipping.phtml',
            'templates/multishipping/address-select.phtml',
            'templates/multishipping/agreements.phtml',
            'templates/multishipping/gift-message.phtml',
        ],
        'paypal' => [
            'templates/paypal/shortcut.phtml',
            'templates/paypal/review.phtml',
            'templates/paypal/billing-agreement.phtml',
            'templates/script/component/paypal-review.phtml',
            'layout/loki_theme_luma_paypal_review.xml',
            'layout/loki_theme_paypal_express_review.xml',
            'layout/loki_theme_paypal_payflowexpress_review.xml',
            'layout/loki_theme_paypal_billing_agreement_view.xml',
        ],
        'checkout' => [
            'templates/cart/checkout-link.phtml',
            'templates/checkout/registration.phtml',
        ],
        'customer' => [
            'templates/script/component/customer/forms.phtml',
            'templates/script/component/customer/regions.phtml',
            'templates/script/component/customer/logout.phtml',
            'templates/script/component/storefront.phtml',
            'templates/sidebar/reorder.phtml',
            'layout/loki_theme_customer_account_logoutsuccess.xml',
            'layout/loki_theme_customer_account_create.xml',
            'layout/loki_theme_customer_address_form.xml',
            'layout/loki_theme_multishipping_checkout_register.xml',
            'layout/loki_theme_multishipping_checkout_address_newshipping.xml',
            'layout/loki_theme_multishipping_checkout_address_newbilling.xml',
            'layout/loki_theme_multishipping_checkout_address_editaddress.xml',
            'layout/loki_theme_multishipping_checkout_address_editshipping.xml',
            'layout/loki_theme_multishipping_checkout_address_editbilling.xml',
            'layout/loki_theme_luma_regions.xml',
        ],
        'wishlist' => [
            'templates/script/function/data-post.phtml',
            'templates/sidebar/wishlist.phtml',
            'templates/script/component/sidebar.phtml',
            'layout/loki_theme_wishlist_index_configure.xml',
        ],
        'compare' => [
            'templates/compare/link.phtml',
            'templates/sidebar/compare.phtml',
            'templates/script/component/sidebar.phtml',
            'templates/script/component/storefront.phtml',
        ],
        'reviews' => [
            'templates/review/list.phtml',
            'templates/script/component/storefront.phtml',
        ],
        'contact' => [
            'templates/script/component/customer/forms.phtml',
        ],
        'newsletter' => [
            'templates/script/component/newsletter.phtml',
        ],
        'captcha' => [
            'templates/script/component/storefront.phtml',
        ],
        'giftmessages' => [
            'templates/gift-message/cart.phtml',
            'templates/script/component/storefront.phtml',
        ],
        'recaptcha' => [
            'templates/recaptcha/widget.phtml',
            'templates/script/component/recaptcha.phtml',
        ],
        'dob' => [
            'templates/customer/dob.phtml',
            'templates/script/component/date-of-birth.phtml',
        ],
        'password' => [
            'templates/script/component/password.phtml',
        ],
        'catalog' => [
            'web/js/catalog.js',
            'web/css/catalog.css',
            'templates/catalog/gallery.phtml',
            'templates/catalog/options.phtml',
            'templates/catalog/date.phtml',
            'templates/catalog/breadcrumbs.phtml',
            'templates/catalog/recent.phtml',
            'templates/catalog/updatecart.phtml',
            'layout/loki_theme_catalog_product_view.xml',
        ],
        'search' => [
            'templates/catalog/search.phtml',
            'templates/catalog/search-log.phtml',
            'layout/loki_theme_catalogsearch_result_index.xml',
            'web/js/catalog.js',
        ],
        'configurable' => [
            'templates/catalog/configurable.phtml',
            'web/js/catalog.js',
        ],
        'bundle' => [
            'templates/catalog/bundle.phtml',
            'templates/catalog/bundle-summary.phtml',
            'web/js/catalog.js',
        ],
        'grouped' => [
            'web/js/catalog.js',
        ],
        'downloadable' => [
            'templates/catalog/downloadable.phtml',
            'web/js/catalog.js',
        ],
        'swatches' => [
            'templates/catalog/listing-swatches.phtml',
            'templates/catalog/configurable.phtml',
            'web/js/catalog.js',
        ],
        'msrp' => [
            'templates/catalog/msrp.phtml',
            '../../Observer/ReplaceCoreTemplates.php',
        ],
        'cookies' => [
            'templates/customer/cookie-notice.phtml',
            'templates/script/component/cookie-notice.phtml',
        ],
        'shell' => [
            'layout/loki_theme_default.xml',
            'layout/loki_theme_remove_legacy_js.xml',
            'templates/script/component/dropdown.phtml',
            'templates/script/component/main-menu.phtml',
            'templates/script/component/mobile-menu.phtml',
            'templates/script/component/top-links.phtml',
            'templates/script/function/safe-nodes.phtml',
            'templates/script/function/tabs.phtml',
            'templates/script/function/toggle.phtml',
            'web/css/source/_module.less',
        ],
    ];

    public function testEveryListedReplacementFileExists(): void
    {
        foreach (self::INVENTORY as $feature => $files) {
            foreach ($files as $file) {
                self::assertFileExists($this->getViewPath() . '/' . $file, $feature);
            }
        }
    }

    public function testEveryStorefrontFileBelongsToAFeature(): void
    {
        $iterator = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($this->getViewPath(), FilesystemIterator::SKIP_DOTS)
        );
        $shipped = [];
        foreach ($iterator as $file) {
            $shipped[] = substr($file->getPathname(), strlen($this->getViewPath()) + 1);
        }

        $listed = array_merge(...array_values(self::INVENTORY));

        self::assertSame([], array_values(array_diff($shipped, $listed)));
    }

    private function getViewPath(): string
    {
        return dirname(__DIR__, 3) . '/view/frontend';
    }
}
