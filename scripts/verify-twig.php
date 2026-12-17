<?php
// Offline rendering uses the same Twig files and static assets. No SDK, account,
// payments or store URL is provided. Source fixtures stay outside the served tree.
if (PHP_SAPI !== 'cli') exit(1);
if (!getenv('TWIG_AUTOLOAD')) {
    fwrite(STDERR, "Set TWIG_AUTOLOAD to a Composer autoloader with twig/twig 3 installed.\n");
    exit(1);
}
require getenv('TWIG_AUTOLOAD');
use Twig\Environment;
use Twig\Loader\ArrayLoader;
use Twig\TwigFilter;
use Twig\TwigFunction;
$base=dirname(__DIR__).'/src';
$src="$base/views/";
class ThemeFields {
  function __construct(public array $values){}
  function get($key,$default=null){return $this->values[$key]??$default;}
  function set($key,$v){$this->values[$key]=$v;}
  function toArray(){return $this->values;}
}
$views=[];
foreach(new RecursiveIteratorIterator(new RecursiveDirectoryIterator($src)) as $file){
  if (!$file->isFile() || $file->getExtension()!='twig') continue;
  $key=str_replace('/','.',substr($file->getPathname(),strlen($src),-5));
  $s=file_get_contents($file);
  $s=str_replace(["{% hook 'body:classes' %}",'{% hook head %}', '{% component home %}'], ['{{ body_slug }}','<title>{{ page.title }}</title>','{{ home_blocks|raw }}'], $s);
  $views[$key]=preg_replace('/{%\s*(?:hook|component)\s+.*?%}/s', '', $s);
}
$twig=new Environment(new ArrayLoader($views),['autoescape'=>'html']);
$twig->addFilter(new TwigFilter('asset', fn($path)=>'/assets/'.$path));
foreach(['cdn','money','number','is_placeholder'] as $f) $twig->addFilter(new TwigFilter($f,fn($v)=>$v));
$twig->addFunction(new TwigFunction('is_page',fn()=>false));
$twig->addFunction(new TwigFunction('pluralize',fn($k)=>''));
$twig->addFunction(new TwigFunction('link',function($k)use(&$lang){return '/'.$lang.($k==='/'?'':'/'.ltrim($k,'/'));}));
$twig->addFunction(new TwigFunction('trans',function($key,$vars=[])use(&$strings,&$missing){
  $value=$strings;
  foreach(explode('.',$key) as $part)$value=$value[$part]??null;
  if(!is_string($value)){ $missing[$key]=true;return ''; }
  foreach($vars as $k=>$v)$value=str_replace('{{'.$k.'}}',$v,$value);
  return $value;
}));
$failures=[];
foreach($views as $k=>$v)try{$twig->load($k);}catch(Throwable $t){$failures[]=$k.': '.$t->getMessage();}
echo count($views)." views, ".count($failures)." compilation errors\n".implode("\n",$failures)."\n";
$sections=['about','training','certifications','professional','business','resources','learning','career-network-preview'];
$write = in_array('--preview', $argv, true);
$outDir = dirname(__DIR__).'/.preview';
if ($write && !is_dir($outDir)) mkdir($outDir);
foreach(['ar','en'] as $lang){
  $strings=json_decode(file_get_contents("$base/locales/$lang.json"),true);
  $fields=[];foreach($sections as $name) $fields['kafaat_page_'.($name=='career-network-preview'?'preview':$name)]='/'.$lang.'/'.$name;
  $brand=$strings['uoctc']['brand']['name'];
  $baseData=['store'=>['settings'=>['is_multilingual'=>true,'tax'=>[]],'contacts'=>[]],
   'theme'=>['mode'=>'preview','settings'=>new ThemeFields($fields),'is_rtl'=>$lang=='ar'],'language'=>['code'=>$lang],
   'cart'=>['items'=>[],'options'=>[]],'home_blocks'=>'','user'=>[]];
  foreach(array_merge(['home'],$sections,['cart','search','test-unmapped']) as $name){
   $missing=[];$file='page-single';$fixture=str_starts_with($name,'test-');$d=$baseData;
   $title=$strings['uoctc']['nav'][$name]??$strings['uoctc'][$name]['title']??$brand;
   $d['page']=['url'=>'/'.$lang.'/'.$name,'title'=>$title,'slug'=>'page-single'];
   switch ($name){
    case 'home':$file='index';break;
    case 'career-network-preview': $d['page']['title']=$strings['uoctc']['network']['preview']['title'];break;
    case 'cart':
      $file='cart'; $d['page']['title']=$strings['blocks']['header']['cart']; break;
    case 'search': $file='product/index'; $d['page']['title']=$strings['uoctc']['search']['title'];break;
    case 'test-unmapped':$d['theme']['settings']=new ThemeFields([]);break;
   }
   // Exercise the actual shipped defaults on the home page and shop routes.
   // The direct /ar/<section> and /en/<section> test paths also verify native mapping.
   if (!in_array($name,$sections)) $d['theme']['settings']=new ThemeFields([]);
   $d['body_slug']=str_replace('/','-',$file);
   try{
    $html=$twig->render('pages.'.str_replace('/','.',$file),$d);
    if(in_array($name,$sections)&&!str_contains($html,'data-kafaat-page="'))throw new Exception('Page dispatch failed');
    if($name==='home'&&substr_count($html,'class="linkrow"')!==6)throw new Exception('Missing home rows');
    if($name==='home'){
        if(substr_count($html,'<template data-kafaat-template=')!==8 || !str_contains($html,'data-kafaat-template="career-network-preview"') || str_contains($html,'href="/'.$lang.'#/career-network-preview'))throw new Exception('Unexpected inline section');
        foreach(array_slice($sections,0,7) as $section){
            if(!str_contains($html,'href="/'.$lang.'#/'.$section.'"') || !str_contains($html,'data-kafaat-page="'.$section.'"'))throw new Exception('Missing internal route '.$section);
        }
    }
    if($name==='test-unmapped'&&(str_contains($html,'data-kafaat-page=')||str_contains($html,'href="/training')))throw new Exception('Unmapped route');
    $allMissing=array_keys($missing);
    if($allMissing)echo $lang.' '.$name.' platform translations '.implode(',',$allMissing)."\n";
    if(array_filter($allMissing,fn($k)=>str_starts_with($k,'uoctc.')))throw new Exception('Missing Kafaat keys');
    if (!$write) continue;
    // Web components normally provided by Twilight. Keep the theme bundle and all CSS.
    $html=preg_replace('~<script [^>]*src="/assets/(?!kafaat\.js)[^"]+"></script>~','',$html);
    $html=preg_replace('~<link [^>]*href="fonts/sallaicons.css"\s*/?>~','',$html);
    $html=preg_replace('~<salla-cart-summary [^>]+>(.*?)</salla-cart-summary>~s','<a class="header-action" href="/'.$lang.'/cart">$1</a>',$html);
    // In the offline preview only, stand in for Twilight's missing UI and icon font with source icons.
    $html=preg_replace('~<salla-user-menu [^>]+></salla-user-menu>~','<span class="header-action" aria-hidden="true"><svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6.578 15.482C5.163 16.324 1.453 18.044 3.713 20.197C4.816 21.248 6.045 22 7.591 22H16.409C17.955 22 19.184 21.248 20.287 20.197C22.547 18.044 18.837 16.324 17.422 15.482C14.105 13.506 9.895 13.506 6.578 15.482Z"></path><path d="M16.5 6.5C16.5 8.985 14.485 11 12 11C9.515 11 7.5 8.985 7.5 6.5C7.5 4.015 9.515 2 12 2C14.485 2 16.5 4.015 16.5 6.5Z"></path></svg></span>',$html);
    $html=str_replace('<i class="sicon-shopping-bag icon"></i>','<i class="icon" aria-hidden="true"><svg aria-hidden="true" viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 7H16C17.8856 7 18.8284 7 19.4142 7.58579C20 8.17157 20 9.11438 20 11V15C20 18.2998 20 19.9497 18.9749 20.9749C17.9497 22 16.2998 22 13 22H11C7.70017 22 6.05025 22 5.02513 20.9749C4 19.9497 4 18.2998 4 15V11C4 9.11438 4 8.17157 4.58579 7.58579C5.17157 7 6.11438 7 8 7Z"></path><path d="M16 9.5C16 5.63401 14.2091 2 12 2C9.79086 2 8 5.63401 8 9.5"></path></svg></i>',$html);
    if ($write && !$fixture && file_put_contents("$outDir/$lang-$name.html", $html) === false) {
        throw new Exception('Failed to save rendered output');
    }
   }catch(Throwable $e){echo "ERROR $lang $name ".$e->getMessage()."\n";$failures[]=$name;}
  }
  $native=$twig->render('pages.index', $baseData);
  if(str_contains($native, 'data-kafaat-template=') || !str_contains($native, 'href="/'.$lang.'/training"')) $failures[]='mapped home';
  $live=$baseData;
  $live['theme']['mode']='live';
  $live['theme']['settings']=new ThemeFields([]);
  $liveHome=$twig->render('pages.index',$live);
  if(substr_count($liveHome,'<template data-kafaat-template=')!==7 || str_contains($liveHome,'data-np-body')) $failures[]='public pages';
  $partial=$live;
  $partial['theme']['settings']=new ThemeFields(['kafaat_page_training'=>[$lang=>'/'.$lang.'/training']]);
  $mixed=$twig->render('pages.index',$partial);
  if(substr_count($mixed,'<template data-kafaat-template=')!==6 || str_contains($mixed,'data-kafaat-template="training"') || !str_contains($mixed,'href="/'.$lang.'/training"') || !str_contains($mixed,'href="/'.$lang.'#/resources#guide"')) $failures[]='mixed routes';
  $check=$baseData;
  $check['theme']['settings']=new ThemeFields(['product_card_layout'=>[['value'=>'horizontal']]]);
  $check['page']=['slug'=>'product.index.search','title'=>$brand];
  if (!str_contains($twig->render('pages.product.index',$check), 'data-view="list"')) $failures[]='dropdown';
  $one=$twig->render('components.home.uoctc-hero',$baseData+['component'=>['scenes'=>'one','shade'=>'strong','scene1_title1'=>$brand,'scene1_link'=>'javascript:alert(1)']]);
  $html=$twig->render('pages.index',array_replace($baseData,['home_blocks'=>$one]));
  if(substr_count($html,'class="hero-track')!==1||!str_contains($html,'uo-hero-one')||str_contains($html,'javascript:alert')||str_contains($html,'data-kafaat-defaults'))$failures[]='placed home';
}
if($failures){echo implode(';',$failures)."\n";exit(1);}
echo "Rendering, fallback and dispatch passed\n";
