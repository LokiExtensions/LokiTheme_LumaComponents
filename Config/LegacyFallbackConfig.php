<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Config;

use Magento\Framework\App\Request\Http;
use Magento\Framework\ObjectManager\ResetAfterRequestInterface;

class LegacyFallbackConfig implements ResetAfterRequestInterface
{
    private const LEGACY_ROUTES = [
        'braintree_',
        'paypal_hostedpro_',
        'paypal_payflow_',
        'paypal_payflowadvanced_',
        'paypal_payflowexpress_',
        'paypal_transparent_',
    ];

    private array $requests = [];

    public function __construct(
        private readonly Http $request,
        private readonly BraintreeConfig $braintreeConfig,
        private readonly MultishippingPaymentConfig $multishippingPaymentConfig
    ) {
    }

    public function appliesToStore(): bool
    {
        return $this->braintreeConfig->hasStorefrontWallet();
    }

    public function appliesToRequest(): bool
    {
        $action = (string)$this->request->getFullActionName();

        return $this->requests[$action] ??= $this->requiresLegacyScripts($action);
    }

    public function _resetState(): void // phpcs:ignore PSR2.Methods.MethodDeclaration.Underscore
    {
        $this->requests = [];
    }

    private function requiresLegacyScripts(string $action): bool
    {
        foreach (self::LEGACY_ROUTES as $route) {
            if (str_starts_with($action, $route)) {
                return true;
            }
        }

        return match ($action) {
            'vault_cards_listaction' => $this->braintreeConfig->isInstalled(),
            'multishipping_checkout_billing' => $this->multishippingPaymentConfig->requiresLegacyForms(),
            default => false,
        };
    }
}
