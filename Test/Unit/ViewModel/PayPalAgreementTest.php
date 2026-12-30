<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\ViewModel;

use LokiTheme\LumaComponents\ViewModel\PayPalAgreement;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Store\Model\ScopeInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class PayPalAgreementTest extends TestCase
{
    /**
     * @dataProvider settings
     */
    #[DataProvider('settings')]
    public function testQuestionIsOnlyEnabledWhenTheCustomerIsAsked(?string $setting, bool $expected): void
    {
        $config = $this->createMock(ScopeConfigInterface::class);
        $config->expects(self::once())->method('getValue')
            ->with('payment/paypal_express/allow_ba_signup', ScopeInterface::SCOPE_STORE)
            ->willReturn($setting);

        self::assertSame($expected, (new PayPalAgreement($config))->isQuestionEnabled());
    }

    public static function settings(): array
    {
        return [['ask', true], ['auto', false], ['never', false], [null, false]];
    }
}
