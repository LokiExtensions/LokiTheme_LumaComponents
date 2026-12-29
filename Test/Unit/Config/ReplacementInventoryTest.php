<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Unit\Config;

use LokiTheme\LumaComponents\Config\ReplacementConfig;
use PHPUnit\Framework\TestCase;

class ReplacementInventoryTest extends TestCase
{
    public function testEveryListedReplacementFileExists(): void
    {
        $inventory = $this->getInventory();
        self::assertEqualsCanonicalizing(ReplacementConfig::REQUIRED_FEATURES, array_keys($inventory));

        foreach ($inventory as $feature => $files) {
            self::assertNotEmpty($files, $feature);
            foreach ($files as $file) {
                self::assertFileExists(dirname(__DIR__, 3) . '/' . $file, $feature);
            }
        }
    }

    private function getInventory(): array
    {
        $xml = simplexml_load_file(dirname(__DIR__, 3) . '/etc/frontend/di.xml');
        $inventory = [];
        foreach ($xml->xpath('//argument[@name="replacementFiles"]/item') as $feature) {
            foreach ($feature->item as $file) {
                $inventory[(string)$feature['name']][] = trim((string)$file);
            }
        }

        return $inventory;
    }
}
