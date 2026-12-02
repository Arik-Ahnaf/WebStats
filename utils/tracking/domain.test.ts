import { describe, expect, it } from 'vitest';
import { domainForUrl, isExcludedHost, parseTrackedUrl } from './domain';

describe('domainForUrl', () => {
  it('rolls subdomains, paths, queries and ports up to the registrable domain', () => {
    for (const url of [
      'https://youtube.com/',
      'https://www.youtube.com/watch?v=1',
      'https://m.youtube.com/feed#top',
      'http://WWW.YouTube.com.:8080/a/b',
      'https://music.youtube.com/',
    ]) {
      expect(domainForUrl(url)).toBe('youtube.com');
    }
  });

  it('uses the Public Suffix List for multi-part suffixes', () => {
    expect(domainForUrl('https://news.bbc.co.uk/sport')).toBe('bbc.co.uk');
    expect(domainForUrl('https://www.example.com.au/')).toBe('example.com.au');
    expect(domainForUrl('https://mail.google.com/mail/u/0')).toBe('google.com');
  });

  it('keeps sites on private suffixes apart', () => {
    expect(domainForUrl('https://alice.github.io/blog')).toBe('alice.github.io');
    expect(domainForUrl('https://bob.github.io/')).toBe('bob.github.io');
    expect(domainForUrl('https://foo.blogspot.com/')).toBe('foo.blogspot.com');
  });

  it('keeps hosts without a registrable domain as their hostname', () => {
    expect(domainForUrl('http://localhost:3000/app')).toBe('localhost');
    expect(domainForUrl('http://192.168.1.1/admin')).toBe('192.168.1.1');
    expect(domainForUrl('http://[::1]:8080/')).toBe('::1');
    expect(domainForUrl('http://intranet/wiki')).toBe('intranet');
    expect(domainForUrl('https://github.io/')).toBe('github.io');
  });

  it('ignores browser, extension, file and malformed URLs', () => {
    for (const url of [
      'chrome://newtab/',
      'chrome://extensions/',
      'about:blank',
      'about:newtab',
      'edge://settings',
      'chrome-extension://abc/popup.html',
      'moz-extension://abc/popup.html',
      'file:///home/me/notes.html',
      'data:text/html,hi',
      'view-source:https://example.com',
      '',
      'not a url',
    ]) {
      expect(domainForUrl(url)).toBeNull();
    }
  });

  it('returns the hostname alongside the domain', () => {
    expect(parseTrackedUrl('https://Docs.Google.com/document/d/1')).toEqual({
      domain: 'google.com',
      hostname: 'docs.google.com',
    });
  });
});

describe('isExcludedHost', () => {
  it('excludes the site and its subdomains', () => {
    expect(isExcludedHost('google.com', ['google.com'])).toBe(true);
    expect(isExcludedHost('mail.google.com', ['google.com'])).toBe(true);
    expect(isExcludedHost('notgoogle.com', ['google.com'])).toBe(false);
  });

  it('can exclude one subdomain only', () => {
    expect(isExcludedHost('mail.google.com', ['mail.google.com'])).toBe(true);
    expect(isExcludedHost('docs.google.com', ['mail.google.com'])).toBe(false);
    expect(isExcludedHost('google.com', ['mail.google.com'])).toBe(false);
  });

  it('tolerates www, case, trailing dots and blank entries', () => {
    expect(isExcludedHost('www.github.com', ['WWW.GitHub.com.'])).toBe(true);
    expect(isExcludedHost('github.com', [' ', ''])).toBe(false);
  });
});
