<?php
declare(strict_types=1);

namespace LokiTheme\LumaComponents\Plugin;

use LokiTheme\LumaComponents\Config\ActivationConfig;
use Magento\Framework\App\Response\Http as HttpResponse;
use Magento\Framework\App\ResponseInterface;
use Magento\Framework\Controller\ResultInterface;
use Magento\Framework\View\Result\Page;

class RemoveBodyBindings
{
    private const BODY_TAG = '~</head>\s*+<body\b(?:[^>"\']++|"[^"]*+"|\'[^\']*+\')*+>~i';

    private const INITIALIZER = '~\s++data-mage-init\s*+=\s*+(?:"[^"]*+"|\'[^\']*+\')~i';

    public function __construct(
        private readonly ActivationConfig $activationConfig
    ) {
    }

    public function afterRenderResult(
        Page $subject,
        ResultInterface $result,
        ResponseInterface $response
    ): ResultInterface {
        if ($response instanceof HttpResponse && $this->activationConfig->isActive()) {
            $body = (string)$response->getBody();
            $response->setBody(preg_replace_callback(
                self::BODY_TAG,
                static fn (array $match): string => preg_replace(self::INITIALIZER, '', $match[0]) ?? $match[0],
                $body,
                1
            ) ?? $body);
        }

        return $result;
    }
}
