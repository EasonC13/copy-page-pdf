#!/usr/bin/perl
# Native messaging host for "Copy Page as PDF".
# Receives {name, data(base64 pdf)}, writes the PDF to a cache dir and puts the
# FILE on the system clipboard (like copying it in Finder), so Cmd+V attaches it.
use strict; use warnings;
use JSON::PP; use MIME::Base64; use File::Path qw(make_path remove_tree); use File::Spec;
binmode STDIN; binmode STDOUT;

sub reply { my $j = encode_json($_[0]); print pack('V', length $j), $j; STDOUT->flush; }

my $hdr = ''; read(STDIN, $hdr, 4) == 4 or exit 0;
my $len = unpack('V', $hdr); my $buf = ''; my $got = 0;
while ($got < $len) { my $n = read(STDIN, $buf, $len - $got, $got); last unless $n; $got += $n; }
my $msg = eval { decode_json($buf) } or do { reply({ok=>JSON::PP::false, error=>"bad json"}); exit 0 };

my $name = $msg->{name} // 'page.pdf';
$name =~ s{[/\\\x00-\x1f]}{ }g; $name =~ s/^\.+//; $name = 'page.pdf' if $name !~ /\S/;
$name .= '.pdf' unless $name =~ /\.pdf$/i;

my $mac = $^O eq 'darwin';
my $root = $mac ? "$ENV{HOME}/Library/Caches/CopyPagePDF" : ($ENV{XDG_CACHE_HOME} || "$ENV{HOME}/.cache") . "/copy-page-pdf";
make_path($root, {mode => 0700});
# prune entries older than 2 days
if (opendir(my $dh, $root)) { for (readdir $dh) { next if /^\./; my $p = "$root/$_"; remove_tree($p) if -M $p > 2; } closedir $dh; }
my $dir = "$root/" . time() . "-$$"; make_path($dir, {mode => 0700});
my $path = "$dir/$name";
open(my $fh, '>:raw', $path) or do { reply({ok=>JSON::PP::false, error=>"write: $!"}); exit 0 };
print $fh decode_base64($msg->{data} // ''); close $fh;

my ($ok, $err) = (0, '');
if ($mac) {
  my $js = q{ObjC.import('AppKit');function run(a){var pb=$.NSPasteboard.generalPasteboard;pb.clearContents;var u=$.NSURL.fileURLWithPath(a[0]);return pb.writeObjects($.NSArray.arrayWithObject(u))?'ok':'fail';}};
  my $out;
  if (open(my $p, '-|', '/usr/bin/osascript', '-l', 'JavaScript', '-e', $js, $path)) { local $/; $out = <$p>; close $p; }
  $ok = defined $out && $out =~ /^ok/; $err = $out // '';
} else {
  my $uri = 'file://' . join('/', map { my $s = $_; $s =~ s/([^A-Za-z0-9._~-])/sprintf('%%%02X', ord $1)/ge; $s } split m{/}, $path);
  if (open(my $p, '|-', 'xclip', '-selection', 'clipboard', '-t', 'text/uri-list', '-i')) { print $p "$uri\r\n"; $ok = close $p; }
  else { $err = "xclip not available" }
}
reply($ok ? {ok=>JSON::PP::true, path=>$path, bytes=>-s $path} : {ok=>JSON::PP::false, error=>"clipboard: $err", path=>$path});
