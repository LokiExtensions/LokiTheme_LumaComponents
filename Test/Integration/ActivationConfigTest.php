<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Integration;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Config\ReplacementConfig;
use LokiTheme\LumaComponents\Config\ThemeConfig;
use Magento\Framework\Component\ComponentRegistrar;
use Magento\Framework\View\DesignInterface;
use Magento\Framework\View\Design\ThemeInterface;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\Config;
use Magento\TestFramework\Helper\Bootstrap;
use PHPUnit\Framework\TestCase;

class ActivationConfigTest extends TestCase
{
    #[AppArea('frontend')]
    #[Config('LokiTheme_LumaComponents/general/themes', 'Magento/luma', 'store', 'default')]
    public function testShippedInventoryActivatesAConfiguredTheme(): void
    {
        $objectManager = Bootstrap::getObjectManager();
        $objectManager->get(DesignInterface::class)->setDesignTheme('Magento/luma', 'frontend');

        self::assertSame([], $objectManager->get(ReplacementConfig::class)->getMissingRequirements());
        self::assertTrue($objectManager->create(ActivationConfig::class)->isActive());
    }

    #[AppArea('frontend')]
    #[Config('LokiTheme_LumaComponents/general/themes', 'Vendor/other', 'store', 'default')]
    public function testUnconfiguredThemeKeepsNativeStorefront(): void
    {
        $objectManager = Bootstrap::getObjectManager();
        $objectManager->get(DesignInterface::class)->setDesignTheme('Magento/luma', 'frontend');

        self::assertFalse($objectManager->create(ActivationConfig::class)->isActive());
    }

    #[AppArea('frontend')]
    #[Config('LokiTheme_LumaComponents/general/themes', 'Magento/luma,Hyva/default-csp', 'store', 'default')]
    public function testAThemeWithoutBlankOrLumaAncestryKeepsItsOwnStorefront(): void
    {
        $theme = $this->createStub(ThemeInterface::class);
        $theme->method('getThemePath')->willReturn('Hyva/default-csp');
        $design = $this->createStub(DesignInterface::class);
        $design->method('getDesignTheme')->willReturn($theme);
        $themeConfig = Bootstrap::getObjectManager()->create(ThemeConfig::class, ['design' => $design]);

        self::assertContains('Hyva/default-csp', $themeConfig->getThemes());
        self::assertFalse($themeConfig->modifyCurrentTheme());
    }

    public function testRuntimeUsesRegisteredModuleSource(): void
    {
        $modulePath = (new ComponentRegistrar())->getPath(ComponentRegistrar::MODULE, 'LokiTheme_LumaComponents');

        self::assertSame(
            realpath($modulePath . '/Config/ActivationConfig.php'),
            (new \ReflectionClass(ActivationConfig::class))->getFileName()
        );
    }
}
