<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Config;

use LokiTheme\LumaComponents\Config\BraintreeConfig;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\Module\Manager;
use Magento\Store\Model\ScopeInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class BraintreeConfigTest extends TestCase
{
    public static function configurations(): array
    {
        return [
            'PayPal' => [true, ['payment/braintree_paypal/active'], true],
            'Apple Pay' => [true, ['payment/braintree_applepay/active'], true],
            'Google Pay' => [true, ['payment/braintree_googlepay/active'], true],
            'cards only' => [true, ['payment/braintree/active'], false],
            'nothing active' => [true, [], false],
            'module disabled' => [false, ['payment/braintree_paypal/active'], false],
        ];
    }

    /**
     * @dataProvider configurations
     */
    #[DataProvider('configurations')]
    public function testOnlyAnEnabledStorefrontWalletCounts(bool $installed, array $active, bool $expected): void
    {
        $modules = $this->createMock(Manager::class);
        $modules->method('isEnabled')->with('PayPal_Braintree')->willReturn($installed);
        $scopeConfig = $this->createMock(ScopeConfigInterface::class);
        $scopeConfig->method('isSetFlag')->willReturnCallback(
            static fn (string $path, string $scope): bool => $scope === ScopeInterface::SCOPE_STORE
                && in_array($path, $active, true)
        );
        $subject = new BraintreeConfig($modules, $scopeConfig);

        self::assertSame($installed, $subject->isInstalled());
        self::assertSame($expected, $subject->hasStorefrontWallet());
    }
}
