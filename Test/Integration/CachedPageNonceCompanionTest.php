<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Integration;

use Magento\Framework\Event\ConfigInterface;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Helper\Bootstrap;
use PHPUnit\Framework\TestCase;

class CachedPageNonceCompanionTest extends TestCase
{
    #[AppArea('frontend')]
    public function testNoncesOfCachedPagesAreRegenerated(): void
    {
        $observers = Bootstrap::getObjectManager()
            ->get(ConfigInterface::class)
            ->getObservers('controller_front_send_response_before');

        self::assertArrayHasKey('refresh_csp_nonces', $observers);
    }
}
