<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Test\Integration\Fixture;

use Magento\Payment\Model\Method\AbstractMethod;

class ScriptedPaymentMethod extends AbstractMethod
{
    protected $_code = 'scripted';
}
