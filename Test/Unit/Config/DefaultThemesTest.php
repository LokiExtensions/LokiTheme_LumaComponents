<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Config;

use PHPUnit\Framework\TestCase;

class DefaultThemesTest extends TestCase
{
    public function testOnlyTheLumaChildThemeIsAppliedByDefault(): void
    {
        $config = simplexml_load_file(dirname(__DIR__, 3) . '/etc/config.xml');

        self::assertSame('Loki/luma', (string)$config->default->LokiTheme_LumaComponents->general->themes);
    }
}
