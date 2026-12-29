<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Eris;

use Eris\Generators;
use Eris\TestTrait;
use LokiTheme\LumaComponents\Config\ActivationConfig;
use LokiTheme\LumaComponents\Observer\RemoveLegacyHtmlBindings;
use Magento\Framework\DataObject;
use Magento\Framework\Event;
use Magento\Framework\Event\Observer;
use PHPUnit\Framework\TestCase;

class LegacyHtmlBindingsTest extends TestCase
{
    use TestTrait;

    public function testRemovingBindingsIsIdempotentAndPreservesIndependentScripts(): void
    {
        $this->forAll(Generators::seq(Generators::elements('a', '&', '"', '<', 'é', '東京')))
            ->then(function (array $characters): void {
                $activation = $this->createMock(ActivationConfig::class);
                $activation->method('isActive')->willReturn(true);
                $content = htmlspecialchars(implode('', $characters), ENT_QUOTES, 'UTF-8');
                $safeScript = '<script>window.preserved = "data-bind";</script>';
                $transport = new DataObject([
                    'html' => '<div data-bind="text: label">' . $content . '</div>' . $safeScript,
                ]);
                $observer = new Observer(['event' => new Event(['transport' => $transport])]);
                $subject = new RemoveLegacyHtmlBindings($activation);
                $subject->execute($observer);
                $cleaned = $transport->getHtml();
                $subject->execute($observer);

                self::assertSame($cleaned, $transport->getHtml());
                self::assertStringContainsString($safeScript, $cleaned);
                self::assertStringNotContainsString('data-bind=', $cleaned);
            });
    }
}
