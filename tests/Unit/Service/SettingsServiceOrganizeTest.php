<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\EbookReader\Tests\Unit\Service;

use OCA\EbookReader\Service\SettingsService;
use OCP\IConfig;
use PHPUnit\Framework\TestCase;

/**
 * The setting "organize": what "Rename / organise" remembers for the next time (issue #86).
 */
class SettingsServiceOrganizeTest extends TestCase {
	private ?string $stored = null;

	private function service(): SettingsService {
		$config = $this->createMock(IConfig::class);
		$config->method('getUserValue')->willReturnCallback(fn (): string => $this->stored ?? '');
		$config->method('setUserValue')->willReturnCallback(function (string $u, string $a, string $k, string $v): void {
			$this->stored = $v;
		});
		return new SettingsService($config);
	}

	public function testNothingIsRememberedAtFirst(): void {
		$this->assertSame(
			['pattern' => '', 'targetFolder' => '', 'afterUpload' => false],
			$this->service()->get('alice')['organize'],
		);
	}

	public function testPatternFolderAndSwitchAreStored(): void {
		$out = $this->service()->set('alice', ['organize' => ['pattern' => ' {author}/{title} ', 'targetFolder' => 'Books\\Sorted/', 'afterUpload' => true]]);
		$this->assertSame(['pattern' => '{author}/{title}', 'targetFolder' => '/Books/Sorted', 'afterUpload' => true], $out['organize']);
		$this->assertSame($out['organize'], $this->service()->get('alice')['organize']);
	}

	public function testAPartialUpdateKeepsTheOtherValues(): void {
		$service = $this->service();
		$service->set('alice', ['organize' => ['pattern' => '{author}/{title}', 'targetFolder' => '/Books']]);
		$out = $service->set('alice', ['organize' => ['afterUpload' => true]]);
		$this->assertSame(['pattern' => '{author}/{title}', 'targetFolder' => '/Books', 'afterUpload' => true], $out['organize']);
	}

	public function testOtherSettingsDoNotResetIt(): void {
		$service = $this->service();
		$service->set('alice', ['organize' => ['pattern' => '{title}', 'afterUpload' => true]]);
		$out = $service->set('alice', ['filenamePattern' => '{author} - {title}']);
		$this->assertSame('{title}', $out['organize']['pattern']);
		$this->assertTrue($out['organize']['afterUpload']);
	}

	public function testBrokenStoredValuesFallBackToTheDefaults(): void {
		$this->stored = (string)json_encode(['organize' => ['pattern' => 5, 'targetFolder' => ['x'], 'afterUpload' => 'yes']]);
		$this->assertSame(['pattern' => '', 'targetFolder' => '', 'afterUpload' => false], $this->service()->get('alice')['organize']);
		$this->stored = (string)json_encode(['organize' => 'nope']);
		$this->assertSame(['pattern' => '', 'targetFolder' => '', 'afterUpload' => false], $this->service()->get('alice')['organize']);
	}

	public function testATooLongPatternIsNotRemembered(): void {
		$out = $this->service()->set('alice', ['organize' => ['pattern' => str_repeat('a', SettingsService::MAX_ORGANIZE_PATTERN + 1)]]);
		$this->assertSame('', $out['organize']['pattern']);
	}
}
